import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { IsInt, Max, Min } from 'class-validator';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentParent, ParentAuthGuard, ParentPrincipal } from '../auth/guards';
import { FamilyAccessService } from '../families/family-access.service';
import { CommandsService } from '../commands/commands.service';
import { localDate } from '../common/time';
import { CommandType } from '../database/entities';
import { UpdateRulesDto } from '../rules/rules.dto';
import { effectiveRules } from '../rules/rules.logic';
import { RulesService } from '../rules/rules.service';

class AddTimeDto {
  @IsInt() @Min(5) @Max(240) minutes: number;
}

/** A child's rules and the quick actions: lock, unlock, +time. */
@ApiTags('children')
@ApiBearerAuth()
@UseGuards(ParentAuthGuard)
@Controller('children')
export class ChildRulesController {
  constructor(
    private readonly access: FamilyAccessService,
    private readonly rules: RulesService,
    private readonly commands: CommandsService,
  ) {}

  @Get(':id/rules')
  async getRules(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const ctx = await this.access.child(p.userId, id);
    const rules = await this.rules.forChild(ctx.child.id);
    return {
      rules,
      /** What the device enforces on the current plan. */
      effective: effectiveRules(rules, ctx.entitlements, localDate(new Date(), ctx.family.timezone)),
      entitlements: ctx.entitlements,
    };
  }

  @Patch(':id/rules')
  async updateRules(
    @CurrentParent() p: ParentPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRulesDto,
  ) {
    const ctx = await this.access.child(p.userId, id);
    return this.rules.update(ctx.child.id, dto, ctx.entitlements, p.userId);
  }

  // ------------------------------------------------------------ quick actions

  @Post(':id/lock')
  @HttpCode(200)
  async lock(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const { child } = await this.access.child(p.userId, id);
    const cmds = await this.commands.issueToChild(child.id, CommandType.Lock, {}, p.userId);
    return { devices: cmds.length };
  }

  @Post(':id/unlock')
  @HttpCode(200)
  async unlock(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const { child } = await this.access.child(p.userId, id);
    const cmds = await this.commands.issueToChild(child.id, CommandType.Unlock, {}, p.userId);
    return { devices: cmds.length };
  }

  @Post(':id/add-time')
  @HttpCode(200)
  async addTime(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AddTimeDto) {
    const ctx = await this.access.child(p.userId, id);
    const rules = await this.rules.addBonusMinutes(ctx.child.id, dto.minutes, ctx.family);
    await this.commands.issueToChild(
      ctx.child.id,
      CommandType.AddTime,
      { minutes: dto.minutes, version: rules.version },
      p.userId,
    );
    return { bonusMinutesToday: rules.bonusMinutes };
  }
}
