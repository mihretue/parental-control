import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, MoreThan, Repository } from 'typeorm';
import { entitlementsFor } from '../billing/entitlements';
import { isInQuietHours } from '../common/time';
import {
  Alert,
  AlertType,
  Child,
  ChildRequest,
  DeviceEvent,
  Family,
  FamilyMember,
  RequestType,
  TamperKind,
  User,
  WebCategory,
} from '../database/entities';
import { PushService } from '../notifications/push.service';
import { DEFAULT_ALERT_CATEGORIES } from '../rules/rules.logic';
import { RulesService } from '../rules/rules.service';
import { decideGrouping } from './alert-grouping';

const CATEGORY_LABEL: Record<string, string> = {
  [WebCategory.Adult]: 'an adult site',
  [WebCategory.Gambling]: 'a gambling site',
  [WebCategory.Drugs]: 'a drugs site',
  [WebCategory.Violence]: 'a violent site',
  custom: 'a site you blocked',
};

const TAMPER_LABEL: Record<string, string> = {
  [TamperKind.VpnOff]: 'turned off web protection',
  [TamperKind.AppDisabled]: 'disabled the app',
  [TamperKind.UninstallAttempt]: 'tried to uninstall the app',
  [TamperKind.PermissionRevoked]: 'removed a permission the app needs',
};

const time = (d: Date, tz: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(d);

/**
 * Turns device events into parent alerts. Pushes carry `data` (type, category, child, count)
 * so the app can show them in the parent's language; title/body are an English fallback.
 */
@Injectable()
export class AlertsService {
  constructor(
    private readonly config: ConfigService,
    private readonly push: PushService,
    private readonly rules: RulesService,
    @InjectRepository(Alert) private readonly alerts: Repository<Alert>,
    @InjectRepository(FamilyMember) private readonly members: Repository<FamilyMember>,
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
      await this.notify(family, alert, { type: alert.type, category, childId: child.id, count: String(alert.count) });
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
    await this.notify(family, alert, { type: alert.type, category: kind, childId: child.id }, true);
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
    await this.notify(family, alert, { type: alert.type, childId: child.id });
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
    await this.notify(family, alert, {
      type: alert.type,
      category: request.type,
      childId: child.id,
      requestId: request.id,
    });
    return alert;
  }

  /** Pushes are held during quiet hours (the alert is still saved) unless `urgent`. */
  private async notify(family: Family, alert: Alert, data: Record<string, string>, urgent = false) {
    const members = await this.members.find({ where: { familyId: family.id }, relations: { user: true } });
    const awake = members
      .map((m) => m.user as User)
      .filter((u) => urgent || !isInQuietHours(new Date(), family.timezone, u.quietStart, u.quietEnd));
    if (!awake.length) return;
    if (awake.length === members.length) {
      await this.push.notifyFamily(family.id, {
        title: alert.title,
        body: alert.body,
        data: { ...data, alertId: alert.id },
      });
      return;
    }
    // Some parents are in quiet hours: send only to the others.
    for (const user of awake) {
      await this.push.notifyUser(user.id, {
        title: alert.title,
        body: alert.body,
        data: { ...data, alertId: alert.id },
      });
    }
  }

  async list(familyId: string, opts: { childId?: string; unreadOnly?: boolean; before?: Date; limit: number }) {
    const qb = this.alerts
      .createQueryBuilder('a')
      .where('a.familyId = :familyId', { familyId })
      .orderBy('a.lastAt', 'DESC')
      .take(opts.limit);
    if (opts.childId) qb.andWhere('a.childId = :childId', { childId: opts.childId });
    if (opts.unreadOnly) qb.andWhere('a.readAt IS NULL');
    if (opts.before) qb.andWhere('a.lastAt < :before', { before: opts.before });
    return qb.getMany();
  }

  async markRead(familyId: string, ids?: string[]) {
    const where = { familyId, readAt: IsNull(), ...(ids?.length ? { id: In(ids) } : {}) };
    const res = await this.alerts.update(where, { readAt: new Date() });
    return { updated: res.affected ?? 0 };
  }
}
