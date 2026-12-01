import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { AlertsService } from '../alerts/alerts.service';
import { CommandsService } from '../commands/commands.service';
import { normalizeDomain } from '../common/domain';
import { ChildRequest, CommandType, Device, RequestStatus, RequestType } from '../database/entities';
import { FamilyContext } from '../families/family-access.service';
import { RulesService } from '../rules/rules.service';

const MAX_PENDING = 5;

@Injectable()
export class RequestsService {
  constructor(
    @InjectRepository(ChildRequest) private readonly requests: Repository<ChildRequest>,
    private readonly alerts: AlertsService,
    private readonly rules: RulesService,
    private readonly commands: CommandsService,
  ) {}

  async createFromDevice(device: Device, dto: { type: RequestType; minutes?: number; target?: string; note?: string }) {
    if (dto.type === RequestType.MoreTime && !dto.minutes) throw new BadRequestException('minutes is required');
    if (dto.type !== RequestType.MoreTime && !dto.target) throw new BadRequestException('target is required');
    let target = dto.target ?? null;
    if (dto.type === RequestType.UnblockSite) {
      target = normalizeDomain(dto.target!);
      if (!target) throw new BadRequestException('target is not a valid website');
    }
    const pending = await this.requests.count({ where: { childId: device.childId, status: RequestStatus.Pending } });
    if (pending >= MAX_PENDING) {
      throw new HttpException('Too many requests are waiting for a parent', HttpStatus.TOO_MANY_REQUESTS);
    }
    // The same ask twice within 2 minutes is a double tap, not a new request.
    const duplicate = await this.requests.findOne({
      where: {
        childId: device.childId,
        type: dto.type,
        status: RequestStatus.Pending,
        createdAt: MoreThan(new Date(Date.now() - 120_000)),
      },
    });
    if (duplicate && duplicate.target === target) return duplicate;

    const request = await this.requests.save(
      this.requests.create({
        childId: device.childId,
        deviceId: device.id,
        type: dto.type,
        minutes: dto.type === RequestType.MoreTime ? dto.minutes! : null,
        target,
        note: dto.note ?? null,
      }),
    );
    await this.alerts.onRequest(device.child, device.child.family, request);
    return request;
  }

  async list(ctx: FamilyContext, status?: RequestStatus) {
    return this.requests
      .createQueryBuilder('r')
      .innerJoin('r.child', 'c')
      .addSelect(['c.id', 'c.name'])
      .where('c.familyId = :familyId', { familyId: ctx.family.id })
      .andWhere(status ? 'r.status = :status' : '1=1', { status })
      .orderBy('r.createdAt', 'DESC')
      .take(100)
      .getMany();
  }

  private async load(ctx: FamilyContext, id: string) {
    const request = await this.requests.findOne({ where: { id }, relations: { child: true } });
    if (!request || request.child.familyId !== ctx.family.id) throw new NotFoundException('Request not found');
    if (request.status !== RequestStatus.Pending) throw new ConflictException(`Request already ${request.status}`);
    return request;
  }

  async approve(ctx: FamilyContext, id: string, userId: string, minutesOverride?: number) {
    const request = await this.load(ctx, id);
    const childId = request.childId;

    if (request.type === RequestType.MoreTime) {
      const minutes = minutesOverride ?? request.minutes!;
      const rules = await this.rules.addBonusMinutes(childId, minutes, ctx.family);
      await this.commands.issueToChild(childId, CommandType.AddTime, { minutes, version: rules.version }, userId);
      request.minutes = minutes;
    } else {
      const rules = await this.rules.forChild(childId);
      if (request.type === RequestType.UnblockApp) {
        // Remove the block (or limit) rule for this app; other rules stay.
        const appRules = rules.appRules.filter((r) => r.appId !== request.target);
        await this.rules.update(childId, { appRules }, ctx.entitlements, userId);
      } else {
        const customAllowedDomains = [...new Set([...rules.customAllowedDomains, request.target!])];
        const customBlockedDomains = rules.customBlockedDomains.filter((d) => d !== request.target);
        await this.rules.update(childId, { customAllowedDomains, customBlockedDomains }, ctx.entitlements, userId);
      }
    }
    return this.decide(request, RequestStatus.Approved, userId);
  }

  async deny(ctx: FamilyContext, id: string, userId: string) {
    return this.decide(await this.load(ctx, id), RequestStatus.Denied, userId);
  }

  private async decide(request: ChildRequest, status: RequestStatus, userId: string) {
    request.status = status;
    request.decidedByUserId = userId;
    request.decidedAt = new Date();
    const saved = await this.requests.save(request);
    // Tell the child's phone so the "waiting" screen updates.
    await this.commands.issueToChild(request.childId, CommandType.SyncRules, { requestId: request.id, status }, userId);
    return saved;
  }
}
