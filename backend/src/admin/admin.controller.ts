import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { ParentAuthGuard, Roles, RolesGuard } from '../auth/guards';
import { BillingService } from '../billing/billing.service';
import { BlocklistsService } from '../blocklists/blocklists.service';
import { Alert, Child, Device, Family, Plan, User, UserRole, WebCategory } from '../database/entities';

class DomainsDto {
  @IsArray() @ArrayMaxSize(200_000) @IsString({ each: true }) domains: string[];
  @ApiPropertyOptional({ example: 'local' }) @IsOptional() @IsString() @MaxLength(50) source?: string;
}

class CodesDto {
  @IsInt() @Min(1) @Max(1000) count: number;
  @IsInt() @Min(1) @Max(730) days: number;
  @ApiPropertyOptional({ example: 'school-bole-2026' }) @IsOptional() @IsString() @MaxLength(100) batch?: string;
}

class GrantDto {
  @IsInt() @Min(1) @Max(730) days: number;
}

class PageQuery {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) skip?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) take?: number;
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(ParentAuthGuard, RolesGuard)
@Roles(UserRole.Admin)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly blocklists: BlocklistsService,
    private readonly billing: BillingService,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Family) private readonly families: Repository<Family>,
    @InjectRepository(Child) private readonly children: Repository<Child>,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectRepository(Alert) private readonly alerts: Repository<Alert>,
  ) {}

  @Get('stats')
  async stats() {
    const dayAgo = new Date(Date.now() - 86_400_000);
    const [parents, families, premium, children, devices, activeDevices, alerts24h] = await Promise.all([
      this.users.count(),
      this.families.count(),
      this.families.count({ where: { plan: Plan.Premium, planExpiresAt: MoreThan(new Date()) } }),
      this.children.count(),
      this.devices.count({ where: { revokedAt: IsNull() } }),
      this.devices.count({ where: { revokedAt: IsNull(), lastSeenAt: MoreThan(dayAgo) } }),
      this.alerts.count({ where: { createdAt: MoreThan(dayAgo) } }),
    ]);
    return {
      parents,
      families,
      premium,
      children,
      devices,
      activeDevices24h: activeDevices,
      alerts24h,
      blocklists: await this.blocklists.versions(),
    };
  }

  @Get('families')
  listFamilies(@Query() q: PageQuery) {
    return this.families.find({ order: { createdAt: 'DESC' }, skip: q.skip ?? 0, take: q.take ?? 50 });
  }

  @Post('families/:id/premium')
  grant(@Param('id', ParseUUIDPipe) id: string, @Body() dto: GrantDto) {
    return this.billing.grantByAdmin(id, dto.days);
  }

  @Post('activation-codes')
  async codes(@Body() dto: CodesDto) {
    return { codes: await this.billing.generateCodes(dto.count, dto.days, dto.batch) };
  }

  @Post('blocklists/:category')
  addDomains(@Param('category', new ParseEnumPipe(WebCategory)) category: WebCategory, @Body() dto: DomainsDto) {
    return this.blocklists.add(category, dto.domains, dto.source ?? 'local');
  }

  @Delete('blocklists/:category')
  removeDomains(@Param('category', new ParseEnumPipe(WebCategory)) category: WebCategory, @Body() dto: DomainsDto) {
    return this.blocklists.remove(category, dto.domains);
  }
}
