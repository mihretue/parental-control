import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { IsEnum, IsIn, IsOptional, IsString, Length, MaxLength, ValidateIf } from 'class-validator';
import { Repository } from 'typeorm';
import { CurrentParent, ParentAuthGuard, ParentPrincipal } from '../auth/guards';
import { effectivePlan } from '../billing/entitlements';
import { isValidHhmm, isValidTimeZone } from '../common/time';
import { Child, Family, Language, ParentPushToken, User } from '../database/entities';
import { FamilyAccessService } from './family-access.service';

class UpdateMeDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(1, 100) name?: string;
  @ApiPropertyOptional({ enum: Language }) @IsOptional() @IsEnum(Language) language?: Language;
  @ApiPropertyOptional({ example: '22:00', nullable: true })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  quietStart?: string | null;
  @ApiPropertyOptional({ example: '06:30', nullable: true })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  quietEnd?: string | null;
}

class PushTokenDto {
  @IsString() @Length(10, 512) token: string;
  @IsIn(['android', 'ios']) platform: 'android' | 'ios';
}

class UpdateFamilyDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(1, 100) name?: string;
  @ApiPropertyOptional({ example: 'Africa/Addis_Ababa' }) @IsOptional() @IsString() @MaxLength(64) timezone?: string;
}

@ApiTags('account')
@ApiBearerAuth()
@UseGuards(ParentAuthGuard)
@Controller()
export class FamiliesController {
  constructor(
    private readonly access: FamilyAccessService,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Family) private readonly families: Repository<Family>,
    @InjectRepository(Child) private readonly children: Repository<Child>,
    @InjectRepository(ParentPushToken) private readonly pushTokens: Repository<ParentPushToken>,
  ) {}

  @Get('me')
  async me(@CurrentParent() p: ParentPrincipal) {
    const user = await this.users.findOneByOrFail({ id: p.userId });
    const ctx = await this.access.forUser(p.userId);
    return { user, familyId: ctx.family.id, familyRole: ctx.role };
  }

  @Patch('me')
  async updateMe(@CurrentParent() p: ParentPrincipal, @Body() dto: UpdateMeDto) {
    for (const v of [dto.quietStart, dto.quietEnd]) {
      if (v && !isValidHhmm(v)) throw new BadRequestException('Quiet hours must be HH:mm');
    }
    const user = await this.users.findOneByOrFail({ id: p.userId });
    Object.assign(user, dto);
    if (!user.quietStart !== !user.quietEnd) {
      throw new BadRequestException('Set both quiet-hours times, or clear both');
    }
    return this.users.save(user);
  }

  @Post('me/push-tokens')
  async addPushToken(@CurrentParent() p: ParentPrincipal, @Body() dto: PushTokenDto) {
    // A phone can change owner (log out / log in), so the token moves to the current user.
    await this.pushTokens.upsert({ token: dto.token, platform: dto.platform, userId: p.userId }, ['token']);
    return { ok: true };
  }

  @Delete('me/push-tokens/:token')
  async removePushToken(@CurrentParent() p: ParentPrincipal, @Param('token') token: string) {
    await this.pushTokens.delete({ token, userId: p.userId });
    return { ok: true };
  }

  @Get('family')
  async family(@CurrentParent() p: ParentPrincipal) {
    const ctx = await this.access.forUser(p.userId);
    const childCount = await this.children.count({ where: { familyId: ctx.family.id } });
    return {
      ...ctx.family,
      effectivePlan: effectivePlan(ctx.family),
      entitlements: ctx.entitlements,
      role: ctx.role,
      childCount,
    };
  }

  @Patch('family')
  async updateFamily(@CurrentParent() p: ParentPrincipal, @Body() dto: UpdateFamilyDto) {
    const ctx = await this.access.forUser(p.userId);
    this.access.requireOwner(ctx);
    if (dto.timezone && !isValidTimeZone(dto.timezone)) throw new BadRequestException('Unknown timezone');
    await this.families.update({ id: ctx.family.id }, dto);
    return this.families.findOneByOrFail({ id: ctx.family.id });
  }
}
