import { Injectable } from '@nestjs/common';
import { entitlementsFor } from '../billing/entitlements';
import { BlocklistsService } from '../blocklists/blocklists.service';
import { CommandsService } from '../commands/commands.service';
import { localDate } from '../common/time';
import { Device } from '../database/entities';
import { RulesService } from '../rules/rules.service';

/** Everything the phone needs to enforce rules offline. Polled on start, on push and about every 15 min. */
@Injectable()
export class DeviceConfigService {
  constructor(
    private readonly rules: RulesService,
    private readonly commands: CommandsService,
    private readonly blocklists: BlocklistsService,
  ) {}

  async forDevice(device: Device) {
    const family = device.child.family;
    const ent = entitlementsFor(family);
    const [rules, blocklistVersions, commands] = await Promise.all([
      this.rules.effectiveFor(device.childId, ent, family),
      this.blocklists.versions(),
      this.commands.pendingFor(device.id),
    ]);
    return {
      serverTime: new Date().toISOString(),
      timezone: family.timezone,
      today: localDate(new Date(), family.timezone),
      child: { id: device.child.id, name: device.child.name },
      rules,
      blocklistVersions,
      commands: commands.map((c) => ({ id: c.id, type: c.type, payload: c.payload, createdAt: c.createdAt })),
    };
  }
}
