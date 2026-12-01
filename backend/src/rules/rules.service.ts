import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Entitlements } from '../billing/entitlements';
import { CommandsService } from '../commands/commands.service';
import { localDate } from '../common/time';
import { ChildRules, CommandType, Family } from '../database/entities';
import { UpdateRulesDto } from './rules.dto';
import {
  assertWithinPlan,
  effectiveRules,
  EffectiveRules,
  normalizeDomains,
  RuleValidationError,
  validateSchedules,
} from './rules.logic';

@Injectable()
export class RulesService {
  constructor(
    @InjectRepository(ChildRules) private readonly rules: Repository<ChildRules>,
    private readonly commands: CommandsService,
  ) {}

  /** Rules are created lazily with safe defaults: adult + gambling blocked, SafeSearch on. */
  async forChild(childId: string): Promise<ChildRules> {
    const existing = await this.rules.findOne({ where: { childId } });
    if (existing) return existing;
    await this.rules.createQueryBuilder().insert().values({ childId }).orIgnore().execute();
    return this.rules.findOneOrFail({ where: { childId } });
  }

  async update(childId: string, dto: UpdateRulesDto, ent: Entitlements, userId: string): Promise<ChildRules> {
    const rules = await this.forChild(childId);
    const next: ChildRules = { ...rules, ...dto } as ChildRules;
    try {
      validateSchedules(next.schedules);
      if (dto.customBlockedDomains)
        next.customBlockedDomains = normalizeDomains(dto.customBlockedDomains, 'Blocked sites');
      if (dto.customAllowedDomains)
        next.customAllowedDomains = normalizeDomains(dto.customAllowedDomains, 'Allowed sites');
    } catch (err) {
      if (err instanceof RuleValidationError) throw new BadRequestException(err.message);
      throw err;
    }
    const appIds = next.appRules.map((r) => r.appId);
    if (new Set(appIds).size !== appIds.length) throw new BadRequestException('Each app can have only one rule');
    // Check only the lists in this request: after a downgrade, saved Premium settings
    // shouldn't stop the parent from changing something else.
    assertWithinPlan(
      {
        schedules: dto.schedules ?? [],
        appRules: dto.appRules ?? [],
        categoryLimits: dto.categoryLimits ?? [],
        alertCategories: dto.alertCategories ?? [],
      },
      ent,
    );

    next.version = rules.version + 1;
    const saved = await this.rules.save(next);
    await this.commands.issueToChild(childId, CommandType.SyncRules, { version: saved.version }, userId);
    return saved;
  }

  /** Grant extra minutes for today (approved request or "+15 min"). Stacks within the same day. */
  async addBonusMinutes(childId: string, minutes: number, family: Family): Promise<ChildRules> {
    const rules = await this.forChild(childId);
    const today = localDate(new Date(), family.timezone);
    rules.bonusMinutes = (rules.bonusDate === today ? rules.bonusMinutes : 0) + minutes;
    rules.bonusDate = today;
    rules.version += 1;
    return this.rules.save(rules);
  }

  async effectiveFor(childId: string, ent: Entitlements, family: Family): Promise<EffectiveRules> {
    const rules = await this.forChild(childId);
    return effectiveRules(rules, ent, localDate(new Date(), family.timezone));
  }
}
