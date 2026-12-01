import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiPropertyOptional, ApiQuery, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, IsString, IsUrl, Length, Max, Matches, Min } from 'class-validator';
import { Repository } from 'typeorm';
import { CurrentParent, ParentAuthGuard, ParentPrincipal } from '../auth/guards';
import { CommandsService } from '../commands/commands.service';
import { Child, CommandType } from '../database/entities';
import { FamilyAccessService } from '../families/family-access.service';
import { UpdateRulesDto } from '../rules/rules.dto';
import { effectiveRules } from '../rules/rules.logic';
import { RulesService } from '../rules/rules.service';
import { localDate } from '../common/time';
import { ChildrenService } from './children.service';

class CreateChildDto {
  @IsString() @Length(1, 100) name: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(2000) @Max(2100) birthYear?: number;
  @ApiPropertyOptional() @IsOptional() @IsUrl() avatarUrl?: string;
}

class UpdateChildDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(1, 100) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(2000) @Max(2100) birthYear?: number;
  @ApiPropertyOptional() @IsOptional() @IsUrl() avatarUrl?: string;
}

class AddTimeDto {
  @IsInt() @Min(5) @Max(240) minutes: number;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

class UsageQuery {
  @ApiPropertyOptional({ example: '2026-11-25' }) @IsOptional() @Matches(DATE) from?: string;
  @ApiPropertyOptional({ example: '2026-12-01' }) @IsOptional() @Matches(DATE) to?: string;
}

class PageQuery {
  @ApiPropertyOptional() @IsOptional() @IsDateString() before?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200) limit?: number;
}

@ApiTags('children')
@ApiBearerAuth()
@UseGuards(ParentAuthGuard)
@Controller('children')
export class ChildrenController {
  constructor(
    private readonly access: FamilyAccessService,
    private readonly service: ChildrenService,
    private readonly rules: RulesService,
    private readonly commands: CommandsService,
    @InjectRepository(Child) private readonly children: Repository<Child>,
  ) {}

  @Get()
  async list(@CurrentParent() p: ParentPrincipal) {
    return this.service.list(await this.access.forUser(p.userId));
  }

  @Post()
  async create(@CurrentParent() p: ParentPrincipal, @Body() dto: CreateChildDto) {
    return this.service.create(await this.access.forUser(p.userId), dto);
  }

  @Patch(':id')
  async update(
    @CurrentParent() p: ParentPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateChildDto,
  ) {
    const { child } = await this.access.child(p.userId, id);
    Object.assign(child, dto);
    return this.children.save(child);
  }

  @Delete(':id')
  async remove(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const ctx = await this.access.child(p.userId, id);
    this.access.requireOwner(ctx);
    await this.children.delete({ id: ctx.child.id });
    return { ok: true };
  }

  // ------------------------------------------------------------ pairing & devices

  @Post(':id/pairing-code')
  async pairingCode(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const ctx = await this.access.child(p.userId, id);
    return this.service.createPairingCode(ctx, ctx.child);
  }

  @Delete('devices/:deviceId')
  async unpair(@CurrentParent() p: ParentPrincipal, @Param('deviceId', ParseUUIDPipe) deviceId: string) {
    const { device } = await this.access.device(p.userId, deviceId);
    return this.service.unpair(device);
  }

  // ------------------------------------------------------------ dashboard & reports

  @Get(':id/dashboard')
  async dashboard(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const ctx = await this.access.child(p.userId, id);
    return this.service.dashboard(ctx, ctx.child);
  }

  @Get(':id/usage')
  async usage(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string, @Query() q: UsageQuery) {
    const ctx = await this.access.child(p.userId, id);
    return this.service.usageReport(ctx, ctx.child, q.from, q.to);
  }

  @Get(':id/history')
  @ApiQuery({ name: 'before', required: false })
  async history(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string, @Query() q: PageQuery) {
    const ctx = await this.access.child(p.userId, id);
    return this.service.browsingHistory(ctx, ctx.child, q.before ? new Date(q.before) : undefined, q.limit);
  }

  @Get(':id/blocked')
  async blocked(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string, @Query() q: PageQuery) {
    const ctx = await this.access.child(p.userId, id);
    return this.service.blockedAttempts(ctx, ctx.child, q.before ? new Date(q.before) : undefined, q.limit);
  }

  // ------------------------------------------------------------ rules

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
