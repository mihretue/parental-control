import { ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomInt } from 'crypto';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { PremiumRequiredException } from '../billing/premium';
import { Child, Device, PairingCode } from '../database/entities';
import { FamilyContext } from '../families/family-access.service';
import { RulesService } from '../rules/rules.service';
import { deviceView } from './device-view';

/** Children, their pairing codes and unpairing devices. */
@Injectable()
export class ChildrenService {
  constructor(
    private readonly config: ConfigService,
    private readonly rules: RulesService,
    @InjectRepository(Child) private readonly children: Repository<Child>,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectRepository(PairingCode) private readonly codes: Repository<PairingCode>,
  ) {}

  async list(ctx: FamilyContext) {
    const children = await this.children.find({
      where: { familyId: ctx.family.id },
      relations: { devices: true },
      order: { createdAt: 'ASC' },
    });
    return children.map((c) => ({
      id: c.id,
      name: c.name,
      birthYear: c.birthYear,
      avatarUrl: c.avatarUrl,
      devices: c.devices.filter((d) => !d.revokedAt).map((d) => deviceView(d)),
    }));
  }

  async create(ctx: FamilyContext, dto: { name: string; birthYear?: number; avatarUrl?: string }) {
    const count = await this.children.count({ where: { familyId: ctx.family.id } });
    if (count >= ctx.entitlements.maxChildren) {
      throw new PremiumRequiredException('children', `Your plan allows ${ctx.entitlements.maxChildren} child(ren)`);
    }
    const child = await this.children.save(this.children.create({ ...dto, familyId: ctx.family.id }));
    await this.rules.forChild(child.id);
    return child;
  }

  async createPairingCode(ctx: FamilyContext, child: Child) {
    const active = await this.devices.count({ where: { childId: child.id, revokedAt: IsNull() } });
    if (active >= ctx.entitlements.maxDevicesPerChild) {
      throw new PremiumRequiredException(
        'devices',
        `Your plan allows ${ctx.entitlements.maxDevicesPerChild} device(s) per child`,
      );
    }
    // Invalidate earlier unused codes for this child.
    await this.codes.update({ childId: child.id, usedAt: IsNull() }, { expiresAt: new Date() });

    const ttl = this.config.get<number>('pairing.codeTtlMinutes')!;
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
      const clash = await this.codes.findOne({ where: { code, usedAt: IsNull(), expiresAt: MoreThan(new Date()) } });
      if (clash) continue;
      const saved = await this.codes.save(
        this.codes.create({ childId: child.id, code, expiresAt: new Date(Date.now() + ttl * 60_000) }),
      );
      return { code: saved.code, expiresAt: saved.expiresAt };
    }
    throw new ConflictException('Could not generate a pairing code, try again');
  }

  async unpair(device: Device) {
    device.revokedAt = new Date();
    device.pushToken = null;
    await this.devices.save(device);
    return { ok: true };
  }
}
