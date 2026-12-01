import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isInQuietHours } from '../common/time';
import { Alert, Family, FamilyMember, User } from '../database/entities';
import { PushService } from '../notifications/push.service';

/** Sends an alert's push to the family's parents, respecting each parent's quiet hours. */
@Injectable()
export class AlertNotifier {
  constructor(
    private readonly push: PushService,
    @InjectRepository(FamilyMember) private readonly members: Repository<FamilyMember>,
  ) {}

  /** Pushes are held during quiet hours (the alert is still saved) unless `urgent`. */
  async notify(family: Family, alert: Alert, data: Record<string, string>, urgent = false) {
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
}
