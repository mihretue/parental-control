import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { entitlementsFor } from '../billing/entitlements';
import {
  Alert,
  AlertType,
  Child,
  ChildRequest,
  DeviceEvent,
  Family,
  RequestType,
  TamperKind,
} from '../database/entities';
import { DEFAULT_ALERT_CATEGORIES } from '../rules/rules.logic';
import { RulesService } from '../rules/rules.service';
import { decideGrouping } from './alert-grouping';
import { AlertNotifier } from './alert-notifier.service';
import { CATEGORY_LABEL, TAMPER_LABEL, time } from './alert-text';

/**
 * Turns device events into parent alerts. Pushes carry `data` (type, category, child, count)
 * so the app can show them in the parent's language; title/body are an English fallback.
 */
@Injectable()
export class AlertsService {
  constructor(
    private readonly config: ConfigService,
    private readonly rules: RulesService,
    private readonly notifier: AlertNotifier,
    @InjectRepository(Alert) private readonly alerts: Repository<Alert>,
  ) {}

  async onBlockedSite(child: Child, family: Family, event: DeviceEvent): Promise<Alert | null> {
    const ent = entitlementsFor(family);
    if (!ent.blockedSiteAlerts) return null;
    const rules = await this.rules.forChild(child.id);
    const category = event.category ?? 'custom';
    const alerting = rules.alertCategories.filter(
      (c) => ent.extraAlertCategories || DEFAULT_ALERT_CATEGORIES.includes(c),
    ) as string[];
    if (!alerting.includes(category)) return null;

    const windowMin = this.config.get<number>('alerts.groupWindowMinutes')!;
    const threshold = this.config.get<number>('alerts.groupPushThreshold')!;
    const now = event.occurredAt;
    const open = await this.alerts.findOne({
      where: {
        childId: child.id,
        type: AlertType.BlockedSite,
        category,
        lastAt: MoreThan(new Date(now.getTime() - windowMin * 60_000)),
      },
      order: { lastAt: 'DESC' },
    });
    const decision = decideGrouping(open, now, windowMin, threshold);
    const label = CATEGORY_LABEL[category] ?? `a ${category} site`;

    let alert: Alert;
    if (decision.action === 'create') {
      alert = await this.alerts.save(
        this.alerts.create({
          familyId: family.id,
          childId: child.id,
          type: AlertType.BlockedSite,
          category,
          title: `${child.name} tried to open ${label}`,
          body: `Blocked at ${time(now, family.timezone)}${event.domain ? ` (${event.domain})` : ''}.`,
          firstAt: now,
          lastAt: now,
          data: { domains: event.domain ? [event.domain] : [] },
        }),
      );
    } else {
      alert = open!;
      const domains = new Set<string>((alert.data.domains as string[] | undefined) ?? []);
      if (event.domain) domains.add(event.domain);
      const minutes = Math.max(1, Math.round((now.getTime() - alert.firstAt.getTime()) / 60_000));
      alert.count = decision.count;
      alert.lastAt = now;
      alert.readAt = null;
      alert.title = `${child.name} tried to open ${label} ${decision.count} times`;
      alert.body = `${decision.count} attempts in ${minutes} min, all blocked.`;
      alert.data = { ...alert.data, domains: [...domains].slice(0, 20) };
      alert = await this.alerts.save(alert);
    }
    if (decision.push) {
      await this.notifier.notify(family, alert, {
        type: alert.type,
        category,
        childId: child.id,
        count: String(alert.count),
      });
    }
    return alert;
  }

  async onTamper(child: Child, family: Family, event: DeviceEvent): Promise<Alert | null> {
    if (!entitlementsFor(family).tamperAlerts) return null;
    const kind = String(event.meta.kind ?? TamperKind.VpnOff);
    const alert = await this.alerts.save(
      this.alerts.create({
        familyId: family.id,
        childId: child.id,
        type: AlertType.Tamper,
        category: kind,
        title: `${child.name} ${TAMPER_LABEL[kind] ?? 'changed protection settings'}`,
        body: `At ${time(event.occurredAt, family.timezone)}. Check the phone.`,
        firstAt: event.occurredAt,
        lastAt: event.occurredAt,
      }),
    );
    // Tamper alerts ignore quiet hours: protection may be off right now.
    await this.notifier.notify(family, alert, { type: alert.type, category: kind, childId: child.id }, true);
    return alert;
  }

  async onLimitReached(child: Child, family: Family, event: DeviceEvent): Promise<Alert> {
    const scope = event.appId ? `on ${String(event.meta.label ?? event.appId)}` : 'for today';
    const alert = await this.alerts.save(
      this.alerts.create({
        familyId: family.id,
        childId: child.id,
        type: AlertType.LimitReached,
        category: event.appId ? 'app' : 'daily',
        title: `${child.name} reached the time limit ${scope}`,
        body: 'The phone is locked until the limit resets or you give more time.',
        firstAt: event.occurredAt,
        lastAt: event.occurredAt,
        data: event.appId ? { appId: event.appId } : {},
      }),
    );
    await this.notifier.notify(family, alert, { type: alert.type, childId: child.id });
    return alert;
  }

  async onRequest(child: Child, family: Family, request: ChildRequest): Promise<Alert> {
    const what =
      request.type === RequestType.MoreTime ? `${request.minutes} more minutes` : `to unblock ${request.target}`;
    const alert = await this.alerts.save(
      this.alerts.create({
        familyId: family.id,
        childId: child.id,
        type: AlertType.Request,
        category: request.type,
        title: `${child.name} is asking for ${what}`,
        body: request.note ?? 'Tap to approve or deny.',
        firstAt: request.createdAt,
        lastAt: request.createdAt,
        data: { requestId: request.id },
      }),
    );
    await this.notifier.notify(family, alert, {
      type: alert.type,
      category: request.type,
      childId: child.id,
      requestId: request.id,
    });
    return alert;
  }
}
