import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { Alert } from '../database/entities';

/** Reading and marking alerts for the parent app. */
@Injectable()
export class AlertsQueryService {
  constructor(@InjectRepository(Alert) private readonly alerts: Repository<Alert>) {}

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
