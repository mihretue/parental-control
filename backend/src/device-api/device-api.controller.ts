import { Body, Controller, Get, Headers, HttpCode, Param, ParseEnumPipe, Post, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentDevice, DeviceAuthGuard } from '../auth/guards';
import { BlocklistsService } from '../blocklists/blocklists.service';
import { CommandsService } from '../commands/commands.service';
import { Device, WebCategory } from '../database/entities';
import { RequestsService } from '../requests/requests.service';
import {
  AckCommandsDto,
  DeviceRequestDto,
  AppsReportDto,
  EventsBatchDto,
  HeartbeatDto,
  PairDeviceDto,
  UsageReportDto,
} from './device-api.dto';
import { DeviceApiService } from './device-api.service';
import { DeviceConfigService } from './device-config.service';
import { EventIngestService } from './event-ingest.service';
import { PairingService } from './pairing.service';

/** API used by the app on the child's phone. Authenticated with the device token from pairing. */
@ApiTags('device')
@Controller('device')
export class DeviceApiController {
  constructor(
    private readonly service: DeviceApiService,
    private readonly pairing: PairingService,
    private readonly deviceConfig: DeviceConfigService,
    private readonly ingest: EventIngestService,
    private readonly commands: CommandsService,
    private readonly requests: RequestsService,
    private readonly blocklists: BlocklistsService,
  ) {}

  @Post('pair')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  pair(@Body() dto: PairDeviceDto) {
    return this.pairing.pair(dto);
  }

  @ApiBearerAuth()
  @UseGuards(DeviceAuthGuard)
  @Get('config')
  config(@CurrentDevice() device: Device) {
    return this.deviceConfig.forDevice(device);
  }

  @ApiBearerAuth()
  @UseGuards(DeviceAuthGuard)
  @Post('heartbeat')
  @HttpCode(200)
  heartbeat(@CurrentDevice() device: Device, @Body() dto: HeartbeatDto) {
    return this.service.heartbeat(device, dto);
  }

  @ApiBearerAuth()
  @UseGuards(DeviceAuthGuard)
  @Post('events')
  @HttpCode(200)
  events(@CurrentDevice() device: Device, @Body() dto: EventsBatchDto) {
    return this.ingest.ingest(device, dto.events);
  }

  @ApiBearerAuth()
  @UseGuards(DeviceAuthGuard)
  @Post('usage')
  @HttpCode(200)
  usage(@CurrentDevice() device: Device, @Body() dto: UsageReportDto) {
    return this.service.reportUsage(device, dto);
  }

  @ApiBearerAuth()
  @UseGuards(DeviceAuthGuard)
  @Post('apps')
  @HttpCode(200)
  apps(@CurrentDevice() device: Device, @Body() dto: AppsReportDto) {
    return this.service.reportApps(device, dto);
  }

  @ApiBearerAuth()
  @UseGuards(DeviceAuthGuard)
  @Post('requests')
  request(@CurrentDevice() device: Device, @Body() dto: DeviceRequestDto) {
    return this.requests.createFromDevice(device, dto);
  }

  @ApiBearerAuth()
  @UseGuards(DeviceAuthGuard)
  @Post('commands/ack')
  @HttpCode(200)
  async ack(@CurrentDevice() device: Device, @Body() dto: AckCommandsDto) {
    return { acked: await this.commands.ack(device.id, dto.ids) };
  }

  /**
   * Newline-separated domain list. Send If-None-Match with the last version to get 304
   * when nothing changed. Responses are gzip-compressed.
   */
  @ApiBearerAuth()
  @UseGuards(DeviceAuthGuard)
  @Get('blocklists/:category')
  async blocklist(
    @Param('category', new ParseEnumPipe(WebCategory)) category: WebCategory,
    @Headers('if-none-match') ifNoneMatch: string | undefined,
    @Res() res: Response,
  ) {
    const meta = await this.blocklists.getMeta(category);
    const etag = `"${category}-${meta.version}"`;
    res.setHeader('ETag', etag);
    res.setHeader('X-Blocklist-Version', String(meta.version));
    if (ifNoneMatch === etag) {
      res.status(304).end();
      return;
    }
    res.type('text/plain').send(await this.blocklists.export(category));
  }
}
