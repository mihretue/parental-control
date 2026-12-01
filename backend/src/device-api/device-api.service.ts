import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { addDays, localDate } from '../common/time';
import { AppCategory, Device, EventType, TamperKind, UsageRecord } from '../database/entities';
import { RulesService } from '../rules/rules.service';
import { AppsReportDto, HeartbeatDto, UsageReportDto } from './device-api.dto';
import { EventIngestService } from './event-ingest.service';

/** Device status (heartbeat) and daily app usage from the phone. */
@Injectable()
export class DeviceApiService {
  constructor(
    private readonly rules: RulesService,
    private readonly events: EventIngestService,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectRepository(UsageRecord) private readonly usage: Repository<UsageRecord>,
  ) {}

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
      await this.events.ingest(device, [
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

  /** Whole-day totals so far; a later report replaces the earlier one. */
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

  /** The phone's launchable apps; replaces the previous list. */
  async reportApps(device: Device, dto: AppsReportDto) {
    await this.devices.update({ id: device.id }, { apps: dto.apps });
    return { saved: dto.apps.length };
  }
}
