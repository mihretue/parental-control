import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, MoreThan, Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { AlertsService } from '../alerts/alerts.service';
import { DeviceTokenPayload } from '../auth/guards';
import { entitlementsFor } from '../billing/entitlements';
import { PremiumRequiredException } from '../billing/premium';
import { BlocklistsService } from '../blocklists/blocklists.service';
import { CommandsService } from '../commands/commands.service';
import { normalizeDomain } from '../common/domain';
import { addDays, localDate } from '../common/time';
import {
  AppCategory,
  Device,
  DeviceEvent,
  EventType,
  PairingCode,
  TamperKind,
  UsageRecord,
} from '../database/entities';
import { RulesService } from '../rules/rules.service';
import { DeviceEventDto, HeartbeatDto, PairDeviceDto, UsageReportDto } from './device-api.dto';

/** Events this far in the future are clock errors; clamp them to now. */
const MAX_CLOCK_SKEW_MS = 5 * 60_000;
/** Events older than this are ignored (a phone offline for weeks shouldn't flood alerts). */
const MAX_EVENT_AGE_MS = 7 * 24 * 3600_000;
/** Blocked-site events older than this are stored but don't push an alert. */
const MAX_ALERT_AGE_MS = 60 * 60_000;

@Injectable()
export class DeviceApiService {
  private readonly logger = new Logger(DeviceApiService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
    private readonly dataSource: DataSource,
    private readonly rules: RulesService,
    private readonly commands: CommandsService,
    private readonly alerts: AlertsService,
    private readonly blocklists: BlocklistsService,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectRepository(PairingCode) private readonly codes: Repository<PairingCode>,
    @InjectRepository(DeviceEvent) private readonly events: Repository<DeviceEvent>,
    @InjectRepository(UsageRecord) private readonly usage: Repository<UsageRecord>,
  ) {}

  async pair(dto: PairDeviceDto) {
    const code = await this.codes.findOne({
      where: { code: dto.code, usedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      relations: { child: { family: true } },
    });
    if (!code) throw new NotFoundException('Pairing code is wrong or expired');
    const ent = entitlementsFor(code.child.family);
    const active = await this.devices.count({ where: { childId: code.childId, revokedAt: IsNull() } });
    if (active >= ent.maxDevicesPerChild) throw new PremiumRequiredException('devices');

    const device = await this.dataSource.transaction(async (em) => {
      // Mark the code used first; if another phone raced us, this affects 0 rows.
      const claimed = await em.update(PairingCode, { id: code.id, usedAt: IsNull() }, { usedAt: new Date() });
      if (!claimed.affected) throw new NotFoundException('Pairing code is wrong or expired');
      return em.save(
        em.create(Device, {
          childId: code.childId,
          platform: dto.platform,
          model: dto.model ?? null,
          appVersion: dto.appVersion ?? null,
          pushToken: dto.pushToken ?? null,
          lastSeenAt: new Date(),
        }),
      );
    });
    device.child = code.child;

    const payload: DeviceTokenPayload = { sub: device.id, child: device.childId, typ: 'device' };
    const deviceToken = await this.jwt.signAsync(payload, { secret: this.config.get<string>('jwt.deviceSecret') });
    return {
      deviceToken,
      deviceId: device.id,
      child: { id: code.child.id, name: code.child.name },
      config: await this.getConfig(device),
    };
  }

  /** Everything the device needs to enforce rules offline. Poll on start, on push and every ~15 min. */
  async getConfig(device: Device) {
    const family = device.child.family;
    const ent = entitlementsFor(family);
    const [rules, blocklistVersions, commands] = await Promise.all([
      this.rules.effectiveFor(device.childId, ent, family),
      this.blocklists.versions(),
      this.commands.pendingFor(device.id),
    ]);
    return {
      serverTime: new Date().toISOString(),
      timezone: family.timezone,
      today: localDate(new Date(), family.timezone),
      child: { id: device.child.id, name: device.child.name },
      rules,
      blocklistVersions,
      commands: commands.map((c) => ({ id: c.id, type: c.type, payload: c.payload, createdAt: c.createdAt })),
    };
  }

  async heartbeat(device: Device, dto: HeartbeatDto) {
    const wasFiltering = device.filterActive;
    Object.assign(device, {
      lastSeenAt: new Date(),
      ...(dto.batteryLevel !== undefined && { batteryLevel: dto.batteryLevel }),
      ...(dto.isLocked !== undefined && { isLocked: dto.isLocked }),
      ...(dto.filterActive !== undefined && { filterActive: dto.filterActive }),
      ...(dto.pushToken !== undefined && { pushToken: dto.pushToken }),
      ...(dto.appVersion !== undefined && { appVersion: dto.appVersion }),
    });
    const { child, ...columns } = device;
    await this.devices.save({ ...columns });
    device.child = child;

    // The filter going from on to off is a tamper signal even if the app didn't report it.
    if (wasFiltering && dto.filterActive === false) {
      await this.ingest(device, [
        {
          type: EventType.Tamper,
          meta: { kind: TamperKind.VpnOff, source: 'heartbeat' },
          occurredAt: new Date().toISOString(),
        },
      ]);
    }
    const rules = await this.rules.forChild(device.childId);
    return {
      ok: true,
      rulesVersion: rules.version,
      rulesStale: dto.rulesVersion !== undefined && dto.rulesVersion < rules.version,
    };
  }

  async ingest(device: Device, input: DeviceEventDto[]) {
    const family = device.child.family;
    const ent = entitlementsFor(family);
    const now = Date.now();
    const rows: Partial<DeviceEvent>[] = [];

    for (const e of input) {
      let at = new Date(e.occurredAt).getTime();
      if (Number.isNaN(at)) throw new BadRequestException('Invalid occurredAt');
      if (at > now + MAX_CLOCK_SKEW_MS) at = now;
      if (now - at > MAX_EVENT_AGE_MS) continue;
      // Browsing history is a Premium feature: don't store visits for Free families.
      if (e.type === EventType.SiteVisit && !ent.browsingHistory) continue;
      const domain = e.domain ? normalizeDomain(e.domain) : null;
      if ((e.type === EventType.SiteVisit || e.type === EventType.SiteBlocked) && !domain) continue;
      rows.push({
        deviceId: device.id,
        childId: device.childId,
        clientId: e.clientId ?? null,
        type: e.type,
        domain,
        category: e.category?.toLowerCase() ?? null,
        appId: e.appId ?? null,
        meta: e.meta ?? {},
        occurredAt: new Date(at),
      });
    }
    if (!rows.length) return { accepted: 0, alerts: 0 };

    // Insert, skipping events already received (same clientId); only new ones raise alerts.
    const res = await this.events
      .createQueryBuilder()
      .insert()
      .values(rows as QueryDeepPartialEntity<DeviceEvent>[])
      .orIgnore()
      .returning('*')
      .execute();
    const inserted = (res.raw as Record<string, unknown>[]).map((r) => this.events.create(r as Partial<DeviceEvent>));
    inserted.forEach((e) => (e.occurredAt = new Date(e.occurredAt)));
    inserted.sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());

    let alerts = 0;
    for (const event of inserted) {
      try {
        const alert = await this.dispatch(device, event, now);
        if (alert) alerts++;
      } catch (err) {
        this.logger.error(`Alert for event ${event.id} failed: ${(err as Error).message}`);
      }
    }
    return { accepted: inserted.length, alerts };
  }

  private dispatch(device: Device, event: DeviceEvent, now: number) {
    const { child } = device;
    switch (event.type) {
      case EventType.SiteBlocked:
        return now - event.occurredAt.getTime() > MAX_ALERT_AGE_MS
          ? null
          : this.alerts.onBlockedSite(child, child.family, event);
      case EventType.Tamper:
        return this.alerts.onTamper(child, child.family, event);
      case EventType.LimitReached:
        return this.alerts.onLimitReached(child, child.family, event);
      default:
        return null;
    }
  }

  async reportUsage(device: Device, dto: UsageReportDto) {
    const today = localDate(new Date(), device.child.family.timezone);
    if (dto.date > today || dto.date < addDays(today, -7)) throw new BadRequestException('date out of range');
    if (!dto.apps.length) return { saved: 0 };
    const byApp = new Map(dto.apps.map((a) => [a.appId, a]));
    await this.usage.upsert(
      [...byApp.values()].map((a) => ({
        childId: device.childId,
        deviceId: device.id,
        date: dto.date,
        appId: a.appId,
        label: a.label ?? null,
        category: a.category ?? AppCategory.Other,
        minutes: a.minutes,
      })),
      ['deviceId', 'date', 'appId'],
    );
    return { saved: byApp.size };
  }
}
