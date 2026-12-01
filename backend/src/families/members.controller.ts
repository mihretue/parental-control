import {
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { InjectRepository } from '@nestjs/typeorm';
import { IsString, Length } from 'class-validator';
import { randomInt } from 'crypto';
import { DataSource, IsNull, MoreThan, Repository } from 'typeorm';
import { CurrentParent, ParentAuthGuard, ParentPrincipal } from '../auth/guards';
import { PremiumRequiredException } from '../billing/premium';
import { Child, Family, FamilyInvite, FamilyMember, FamilyRole } from '../database/entities';
import { FamilyAccessService } from './family-access.service';

const INVITE_DAYS = 7;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

class AcceptInviteDto {
  @IsString() @Length(6, 12) code: string;
}

/** Co-parents: the owner invites a second parent with a code; they share the family's children. */
@ApiTags('family')
@ApiBearerAuth()
@UseGuards(ParentAuthGuard)
@Controller('family')
export class MembersController {
  constructor(
    private readonly config: ConfigService,
    private readonly dataSource: DataSource,
    private readonly access: FamilyAccessService,
    @InjectRepository(FamilyMember) private readonly members: Repository<FamilyMember>,
    @InjectRepository(FamilyInvite) private readonly invites: Repository<FamilyInvite>,
  ) {}

  @Get('members')
  async list(@CurrentParent() p: ParentPrincipal) {
    const ctx = await this.access.forUser(p.userId);
    const members = await this.members.find({
      where: { familyId: ctx.family.id },
      relations: { user: true },
      order: { createdAt: 'ASC' },
    });
    return members.map((m) => ({
      userId: m.userId,
      role: m.role,
      name: m.user.name,
      phone: m.user.phone,
      email: m.user.email,
      joinedAt: m.createdAt,
    }));
  }

  @Post('invites')
  async invite(@CurrentParent() p: ParentPrincipal) {
    const ctx = await this.access.forUser(p.userId);
    this.access.requireOwner(ctx);
    if (!ctx.entitlements.coParents) throw new PremiumRequiredException('co_parents');
    const raw = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
    const invite = await this.invites.save(
      this.invites.create({
        familyId: ctx.family.id,
        code: raw,
        createdByUserId: p.userId,
        expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000),
      }),
    );
    return { code: invite.code, expiresAt: invite.expiresAt };
  }

  /**
   * Join another family as co-parent. The parent's own (auto-created) family is removed,
   * which is only allowed while it has no children.
   */
  @Post('invites/accept')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async accept(@CurrentParent() p: ParentPrincipal, @Body() dto: AcceptInviteDto) {
    const code = dto.code
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    return this.dataSource.transaction(async (em) => {
      const invite = await em.findOne(FamilyInvite, {
        where: { code, acceptedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      });
      if (!invite) throw new NotFoundException('Invite code is wrong or expired');
      const current = await em.findOne(FamilyMember, { where: { userId: p.userId } });
      if (current?.familyId === invite.familyId) throw new ConflictException('You are already in this family');
      if (current) {
        const childCount = await em.count(Child, { where: { familyId: current.familyId } });
        const otherMembers = await em.count(FamilyMember, { where: { familyId: current.familyId } });
        if (current.role === FamilyRole.Owner && childCount > 0) {
          throw new ConflictException('Remove the children from your own family before joining another one');
        }
        await em.delete(FamilyMember, { id: current.id });
        if (current.role === FamilyRole.Owner && otherMembers === 1) {
          await em.delete(Family, { id: current.familyId });
        }
      }
      await em.save(
        em.create(FamilyMember, { familyId: invite.familyId, userId: p.userId, role: FamilyRole.CoParent }),
      );
      await em.update(FamilyInvite, { id: invite.id }, { acceptedAt: new Date(), acceptedByUserId: p.userId });
      return { familyId: invite.familyId, role: FamilyRole.CoParent };
    });
  }

  /** The owner removes a co-parent, or a co-parent leaves. They get a new empty family. */
  @Delete('members/:userId')
  async remove(@CurrentParent() p: ParentPrincipal, @Param('userId', ParseUUIDPipe) userId: string) {
    const ctx = await this.access.forUser(p.userId);
    const leaving = userId === p.userId;
    if (!leaving) this.access.requireOwner(ctx);
    const member = await this.members.findOne({ where: { familyId: ctx.family.id, userId } });
    if (!member) throw new NotFoundException('Not a member of this family');
    if (member.role === FamilyRole.Owner) throw new ForbiddenException('The owner cannot leave the family');

    await this.dataSource.transaction(async (em) => {
      await em.delete(FamilyMember, { id: member.id });
      const family = await em.save(
        em.create(Family, { name: 'My family', timezone: this.config.get<string>('defaultTimezone')! }),
      );
      await em.save(em.create(FamilyMember, { familyId: family.id, userId, role: FamilyRole.Owner }));
    });
    return { ok: true };
  }
}
