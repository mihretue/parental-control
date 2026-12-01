import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomInt } from 'crypto';
import { Between, IsNull, LessThan, MoreThan, Repository } from 'typeorm';
import { PremiumRequiredException } from '../billing/premium';
import { addDays, localDate } from '../common/time';
import {
  Alert,
  Child,
  ChildRequest,
  Device,
  DeviceEvent,
  EventType,
  PairingCode,
  RequestStatus,
  UsageRecord,
} from '../database/entities';
import { FamilyContext } from '../families/family-access.service';
import { RulesService } from '../rules/rules.service';

/** A device that hasn't checked in for this long shows as offline. */
const ONLINE_WINDOW_MS = 5 * 60_000;

@Injectable()
export class ChildrenService {
  constructor(
    private readonly config: ConfigService,
    private readonly rules: RulesService,
    @InjectRepository(Child) private readonly children: Repository<Child>,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectRepository(PairingCode) private readonly codes: Repository<PairingCode>,
    @InjectRepository(UsageRecord) private readonly usage: Repository<UsageRecord>,
    @InjectRepository(Alert) private readonly alerts: Repository<Alert>,
    @InjectRepository(ChildRequest) private readonly requests: Repository<ChildRequest>,
    @InjectRepository(DeviceEvent) private readonly events: Repository<DeviceEvent>,
  ) {}

  deviceView(d: Device) {
    return {
      id: d.id,
      platform: d.platform,
      model: d.model,
      appVersion: d.appVersion,
      online: !!d.lastSeenAt && Date.now() - d.lastSeenAt.getTime() < ONLINE_WINDOW_MS,
      lastSeenAt: d.lastSeenAt,
      batteryLevel: d.batteryLevel,
      isLocked: d.isLocked,
      filterActive: d.filterActive,
      pairedAt: d.pairedAt,
    };
  }

  async list(ctx: FamilyContext) {
    const children = await this.children.find({
      where: { familyId: ctx.family.id },
      relations: { devices: true },
      order: { createdAt: 'ASC' },
    });
    return children.map((c) => ({
      id: c.id,
      name: c.name,
      birthYear: c.birthYear,
      avatarUrl: c.avatarUrl,
      devices: c.devices.filter((d) => !d.revokedAt).map((d) => this.deviceView(d)),
    }));
  }

  async create(ctx: FamilyContext, dto: { name: string; birthYear?: number; avatarUrl?: string }) {
    const count = await this.children.count({ where: { familyId: ctx.family.id } });
    if (count >= ctx.entitlements.maxChildren) {
      throw new PremiumRequiredException('children', `Your plan allows ${ctx.entitlements.maxChildren} child(ren)`);
    }
    const child = await this.children.save(this.children.create({ ...dto, familyId: ctx.family.id }));
    await this.rules.forChild(child.id);
    return child;
  }

  async createPairingCode(ctx: FamilyContext, child: Child) {
    const active = await this.devices.count({ where: { childId: child.id, revokedAt: IsNull() } });
    if (active >= ctx.entitlements.maxDevicesPerChild) {
      throw new PremiumRequiredException(
        'devices',
        `Your plan allows ${ctx.entitlements.maxDevicesPerChild} device(s) per child`,
      );
    }
    // Invalidate earlier unused codes for this child.
    await this.codes.update({ childId: child.id, usedAt: IsNull() }, { expiresAt: new Date() });

    const ttl = this.config.get<number>('pairing.codeTtlMinutes')!;
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
      const clash = await this.codes.findOne({ where: { code, usedAt: IsNull(), expiresAt: MoreThan(new Date()) } });
      if (clash) continue;
      const saved = await this.codes.save(
        this.codes.create({ childId: child.id, code, expiresAt: new Date(Date.now() + ttl * 60_000) }),
      );
      return { code: saved.code, expiresAt: saved.expiresAt };
    }
    throw new ConflictException('Could not generate a pairing code, try again');
  }

  async unpair(device: Device) {
    device.revokedAt = new Date();
    device.pushToken = null;
    await this.devices.save(device);
    return { ok: true };
  }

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
      devices: devices.map((d) => this.deviceView(d)),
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
}
