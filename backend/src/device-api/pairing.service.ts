import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, MoreThan, Repository } from 'typeorm';
import { DeviceTokenPayload } from '../auth/guards';
import { entitlementsFor } from '../billing/entitlements';
import { PremiumRequiredException } from '../billing/premium';
import { Device, PairingCode } from '../database/entities';
import { PairDeviceDto } from './device-api.dto';
import { DeviceConfigService } from './device-config.service';

/** Turns a one-time pairing code into a device and its long-lived device token. */
@Injectable()
export class PairingService {
  constructor(
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
    private readonly dataSource: DataSource,
    private readonly deviceConfig: DeviceConfigService,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectRepository(PairingCode) private readonly codes: Repository<PairingCode>,
  ) {}

  async pair(dto: PairDeviceDto) {
    const code = await this.codes.findOne({
      where: { code: dto.code, usedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      relations: { child: { family: true } },
    });
    if (!code) throw new NotFoundException('Pairing code is wrong or expired');
    const ent = entitlementsFor(code.child.family);
    const active = await this.devices.count({ where: { childId: code.childId, revokedAt: IsNull() } });
    if (active >= ent.maxDevicesPerChild) throw new PremiumRequiredException('devices');

    const device = await this.dataSource.transaction(async (em) => {
      // Mark the code used first; if another phone raced us, this affects 0 rows.
      const claimed = await em.update(PairingCode, { id: code.id, usedAt: IsNull() }, { usedAt: new Date() });
      if (!claimed.affected) throw new NotFoundException('Pairing code is wrong or expired');
      return em.save(
        em.create(Device, {
          childId: code.childId,
          platform: dto.platform,
          model: dto.model ?? null,
          appVersion: dto.appVersion ?? null,
          pushToken: dto.pushToken ?? null,
          lastSeenAt: new Date(),
        }),
      );
    });
    device.child = code.child;

    const payload: DeviceTokenPayload = { sub: device.id, child: device.childId, typ: 'device' };
    const deviceToken = await this.jwt.signAsync(payload, { secret: this.config.get<string>('jwt.deviceSecret') });
    return {
      deviceToken,
      deviceId: device.id,
      child: { id: code.child.id, name: code.child.name },
      config: await this.deviceConfig.forDevice(device),
    };
  }
}
