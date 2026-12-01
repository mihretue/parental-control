import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { entitlementsFor, Entitlements } from '../billing/entitlements';
import { Child, Device, Family, FamilyMember, FamilyRole } from '../database/entities';

export interface FamilyContext {
  family: Family;
  role: FamilyRole;
  entitlements: Entitlements;
}

/** Resolves which family a parent belongs to and checks access to its children and devices. */
@Injectable()
export class FamilyAccessService {
  constructor(
    @InjectRepository(FamilyMember) private readonly members: Repository<FamilyMember>,
    @InjectRepository(Child) private readonly children: Repository<Child>,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
  ) {}

  async forUser(userId: string): Promise<FamilyContext> {
    const membership = await this.members.findOne({
      where: { userId },
      relations: { family: true },
      order: { createdAt: 'ASC' },
    });
    if (!membership) throw new NotFoundException('No family for this account');
    return { family: membership.family, role: membership.role, entitlements: entitlementsFor(membership.family) };
  }

  async child(userId: string, childId: string): Promise<{ child: Child } & FamilyContext> {
    const ctx = await this.forUser(userId);
    const child = await this.children.findOne({ where: { id: childId, familyId: ctx.family.id } });
    if (!child) throw new NotFoundException('Child not found');
    return { ...ctx, child };
  }

  async device(userId: string, deviceId: string): Promise<{ device: Device } & FamilyContext> {
    const ctx = await this.forUser(userId);
    const device = await this.devices.findOne({ where: { id: deviceId }, relations: { child: true } });
    if (!device || device.child.familyId !== ctx.family.id) throw new NotFoundException('Device not found');
    return { ...ctx, device };
  }

  requireOwner(ctx: FamilyContext) {
    if (ctx.role !== FamilyRole.Owner) throw new ForbiddenException('Only the family owner can do this');
  }
}
