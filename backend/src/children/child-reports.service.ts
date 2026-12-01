import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, IsNull, LessThan, Repository } from 'typeorm';
import { PremiumRequiredException } from '../billing/premium';
import { addDays, localDate } from '../common/time';
import {
  Alert,
  Child,
  ChildRequest,
  Device,
  DeviceEvent,
  EventType,
  InstalledApp,
  RequestStatus,
  UsageRecord,
} from '../database/entities';
import { FamilyContext } from '../families/family-access.service';
import { RulesService } from '../rules/rules.service';
import { deviceView } from './device-view';

/** What the parent sees about a child: dashboard, usage report, browsing history, blocked attempts. */
@Injectable()
export class ChildReportsService {
  constructor(
    private readonly rules: RulesService,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectRepository(UsageRecord) private readonly usage: Repository<UsageRecord>,
    @InjectRepository(Alert) private readonly alerts: Repository<Alert>,
    @InjectRepository(ChildRequest) private readonly requests: Repository<ChildRequest>,
    @InjectRepository(DeviceEvent) private readonly events: Repository<DeviceEvent>,
  ) {}

  async dashboard(ctx: FamilyContext, child: Child) {
    const today = localDate(new Date(), ctx.family.timezone);
    const [records, devices, recentAlerts, pendingRequests, effective] = await Promise.all([
      this.usage.find({ where: { childId: child.id, date: today } }),
      this.devices.find({ where: { childId: child.id, revokedAt: IsNull() } }),
      this.alerts.find({ where: { childId: child.id }, order: { lastAt: 'DESC' }, take: 5 }),
      this.requests.count({ where: { childId: child.id, status: RequestStatus.Pending } }),
      this.rules.effectiveFor(child.id, ctx.entitlements, ctx.family),
    ]);
    const byApp = this.aggregateApps(records);
    const usedMinutes = byApp.reduce((sum, a) => sum + a.minutes, 0);
    const limit =
      effective.dailyLimitMinutes === null ? null : effective.dailyLimitMinutes + effective.bonusMinutesToday;
    return {
      child: { id: child.id, name: child.name, avatarUrl: child.avatarUrl },
      date: today,
      usedMinutes,
      limitMinutes: limit,
      remainingMinutes: limit === null ? null : Math.max(0, limit - usedMinutes),
      bonusMinutesToday: effective.bonusMinutesToday,
      topApps: byApp.slice(0, 5),
      devices: devices.map((d) => deviceView(d)),
      recentAlerts,
      pendingRequests,
    };
  }

  async usageReport(ctx: FamilyContext, child: Child, from?: string, to?: string) {
    const today = localDate(new Date(), ctx.family.timezone);
    const earliest = addDays(today, -(ctx.entitlements.reportDays - 1));
    const end = to && to < today ? to : today;
    let start = from ?? end;
    const limitedByPlan = start < earliest;
    if (limitedByPlan) start = earliest;
    if (start > end) throw new BadRequestException('"from" must be on or before "to"');

    const records = await this.usage.find({ where: { childId: child.id, date: Between(start, end) } });
    const days = new Map<string, number>();
    for (let d = start; d <= end; d = addDays(d, 1)) days.set(d, 0);
    const categories = new Map<string, number>();
    for (const r of records) {
      days.set(r.date, (days.get(r.date) ?? 0) + r.minutes);
      categories.set(r.category, (categories.get(r.category) ?? 0) + r.minutes);
    }
    return {
      from: start,
      to: end,
      limitedByPlan,
      days: [...days].map(([date, minutes]) => ({ date, minutes })),
      apps: this.aggregateApps(records),
      categories: [...categories]
        .map(([category, minutes]) => ({ category, minutes }))
        .sort((a, b) => b.minutes - a.minutes),
    };
  }

  async browsingHistory(ctx: FamilyContext, child: Child, before?: Date, limit = 50) {
    if (!ctx.entitlements.browsingHistory) throw new PremiumRequiredException('browsing_history');
    const rows = await this.events.find({
      where: {
        childId: child.id,
        type: EventType.SiteVisit,
        ...(before ? { occurredAt: LessThan(before) } : {}),
      },
      order: { occurredAt: 'DESC' },
      take: Math.min(limit, 200),
    });
    return {
      items: rows.map((r) => ({ domain: r.domain, occurredAt: r.occurredAt, deviceId: r.deviceId })),
      nextBefore: rows.length ? rows[rows.length - 1].occurredAt : null,
    };
  }

  async blockedAttempts(ctx: FamilyContext, child: Child, before?: Date, limit = 50) {
    if (!ctx.entitlements.blockedSiteAlerts) throw new PremiumRequiredException('blocked_log');
    const rows = await this.events.find({
      where: {
        childId: child.id,
        type: EventType.SiteBlocked,
        ...(before ? { occurredAt: LessThan(before) } : {}),
      },
      order: { occurredAt: 'DESC' },
      take: Math.min(limit, 200),
    });
    return {
      items: rows.map((r) => ({ domain: r.domain, category: r.category, occurredAt: r.occurredAt })),
      nextBefore: rows.length ? rows[rows.length - 1].occurredAt : null,
    };
  }

  /** Same app on two devices = one row; sorted by minutes, highest first. */
  private aggregateApps(records: UsageRecord[]) {
    const apps = new Map<string, { appId: string; label: string | null; category: string; minutes: number }>();
    for (const r of records) {
      const a = apps.get(r.appId) ?? { appId: r.appId, label: r.label, category: r.category, minutes: 0 };
      a.minutes += r.minutes;
      apps.set(r.appId, a);
    }
    return [...apps.values()].sort((a, b) => b.minutes - a.minutes);
  }

  /** Apps installed on the child's phones (merged), for choosing which to block or limit. */
  async installedApps(child: Child) {
    const devices = await this.devices.find({ where: { childId: child.id, revokedAt: IsNull() } });
    const byId = new Map<string, InstalledApp>();
    for (const d of devices) for (const a of d.apps) byId.set(a.appId, a);
    return [...byId.values()].sort((a, b) => a.label.localeCompare(b.label));
  }
}
