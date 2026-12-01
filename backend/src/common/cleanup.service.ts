import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThan, Not, IsNull, Repository } from 'typeorm';
import { Alert, DeviceCommand, DeviceEvent, EventType, OtpCode, PairingCode } from '../database/entities';

const DAY = 86_400_000;

/** Keeps tables small: browsing history 90 days, other events and alerts 180 days. */
@Injectable()
export class CleanupService {
  private readonly logger = new Logger(CleanupService.name);

  constructor(
    @InjectRepository(DeviceEvent) private readonly events: Repository<DeviceEvent>,
    @InjectRepository(Alert) private readonly alerts: Repository<Alert>,
    @InjectRepository(OtpCode) private readonly otps: Repository<OtpCode>,
    @InjectRepository(PairingCode) private readonly codes: Repository<PairingCode>,
    @InjectRepository(DeviceCommand) private readonly commands: Repository<DeviceCommand>,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async run() {
    const ago = (days: number) => LessThan(new Date(Date.now() - days * DAY));
    const results = await Promise.all([
      this.events.delete({ type: EventType.SiteVisit, occurredAt: ago(90) }),
      this.events.delete({ type: Not(In([EventType.SiteVisit])), occurredAt: ago(180) }),
      this.alerts.delete({ lastAt: ago(180) }),
      this.otps.delete({ createdAt: ago(1) }),
      this.codes.delete({ expiresAt: ago(1) }),
      this.commands.delete({ ackedAt: Not(IsNull()), createdAt: ago(30) }),
      // Commands never picked up in 30 days belong to phones that are gone.
      this.commands.delete({ ackedAt: IsNull(), createdAt: ago(30) }),
    ]);
    this.logger.log(`Cleanup removed ${results.map((r) => r.affected ?? 0).join('/')} rows`);
  }
}
