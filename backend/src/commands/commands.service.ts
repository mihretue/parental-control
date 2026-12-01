import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { CommandType, Device, DeviceCommand } from '../database/entities';
import { PushService } from '../notifications/push.service';

/**
 * Commands are stored until the device acknowledges them, so a phone that was offline
 * still receives "lock" when it reconnects. A silent push asks the device to fetch them now.
 */
@Injectable()
export class CommandsService {
  constructor(
    @InjectRepository(DeviceCommand) private readonly commands: Repository<DeviceCommand>,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    private readonly push: PushService,
  ) {}

  async issueToChild(
    childId: string,
    type: CommandType,
    payload: Record<string, unknown> = {},
    issuedByUserId: string | null = null,
  ): Promise<DeviceCommand[]> {
    const devices = await this.devices.find({ where: { childId, revokedAt: IsNull() } });
    return Promise.all(devices.map((d) => this.issue(d, type, payload, issuedByUserId)));
  }

  async issue(
    device: Device,
    type: CommandType,
    payload: Record<string, unknown> = {},
    issuedByUserId: string | null = null,
  ): Promise<DeviceCommand> {
    // Lock and unlock replace each other: drop any still-pending opposite command.
    if (type === CommandType.Lock || type === CommandType.Unlock) {
      await this.commands.delete({
        deviceId: device.id,
        type: In([CommandType.Lock, CommandType.Unlock]),
        ackedAt: IsNull(),
      });
    }
    // Only one pending sync of each kind is useful.
    if (type === CommandType.SyncRules || type === CommandType.SyncBlocklists) {
      const pending = await this.commands.findOne({ where: { deviceId: device.id, type, ackedAt: IsNull() } });
      if (pending) {
        await this.push.wakeDevice(device.pushToken, { kind: 'commands' });
        return pending;
      }
    }
    const cmd = await this.commands.save(this.commands.create({ deviceId: device.id, type, payload, issuedByUserId }));
    await this.push.wakeDevice(device.pushToken, { kind: 'commands', commandId: cmd.id });
    return cmd;
  }

  async pendingFor(deviceId: string): Promise<DeviceCommand[]> {
    const pending = await this.commands.find({ where: { deviceId, ackedAt: IsNull() }, order: { createdAt: 'ASC' } });
    const undelivered = pending.filter((c) => !c.deliveredAt).map((c) => c.id);
    if (undelivered.length) await this.commands.update({ id: In(undelivered) }, { deliveredAt: new Date() });
    return pending;
  }

  async ack(deviceId: string, commandIds: string[]): Promise<number> {
    if (!commandIds.length) return 0;
    const res = await this.commands.update(
      { deviceId, id: In(commandIds), ackedAt: IsNull() },
      { ackedAt: new Date() },
    );
    return res.affected ?? 0;
  }
}
