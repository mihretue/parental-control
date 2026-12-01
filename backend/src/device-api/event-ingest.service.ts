import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { AlertsService } from '../alerts/alerts.service';
import { entitlementsFor } from '../billing/entitlements';
import { normalizeDomain } from '../common/domain';
import { Device, DeviceEvent, EventType } from '../database/entities';
import { DeviceEventDto } from './device-api.dto';

/** Events this far in the future are clock errors; clamp them to now. */
const MAX_CLOCK_SKEW_MS = 5 * 60_000;
/** Events older than this are ignored (a phone offline for weeks shouldn't flood alerts). */
const MAX_EVENT_AGE_MS = 7 * 24 * 3600_000;
/** Blocked-site events older than this are stored but don't push an alert. */
const MAX_ALERT_AGE_MS = 60 * 60_000;

/** Stores events from the phone (once each, by clientId) and raises alerts for new ones. */
@Injectable()
export class EventIngestService {
  private readonly logger = new Logger(EventIngestService.name);

  constructor(
    private readonly alerts: AlertsService,
    @InjectRepository(DeviceEvent) private readonly events: Repository<DeviceEvent>,
  ) {}

  async ingest(device: Device, input: DeviceEventDto[]) {
    const rows = this.toRows(device, input, Date.now());
    if (!rows.length) return { accepted: 0, alerts: 0 };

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
        if (await this.dispatch(device, event)) alerts++;
      } catch (err) {
        this.logger.error(`Alert for event ${event.id} failed: ${(err as Error).message}`);
      }
    }
    return { accepted: inserted.length, alerts };
  }

  private toRows(device: Device, input: DeviceEventDto[], now: number): Partial<DeviceEvent>[] {
    const ent = entitlementsFor(device.child.family);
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
    return rows;
  }

  private dispatch(device: Device, event: DeviceEvent) {
    const { child } = device;
    switch (event.type) {
      case EventType.SiteBlocked:
        return Date.now() - event.occurredAt.getTime() > MAX_ALERT_AGE_MS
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
}
