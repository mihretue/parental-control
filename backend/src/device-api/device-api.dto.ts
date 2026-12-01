import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { AppCategory, DevicePlatform, EventType, RequestType } from '../database/entities';

export class PairDeviceDto {
  @Matches(/^\d{6}$/) code: string;
  @IsEnum(DevicePlatform) platform: DevicePlatform;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100) model?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30) appVersion?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(512) pushToken?: string;
}

export class HeartbeatDto {
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(100) batteryLevel?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isLocked?: boolean;
  @ApiPropertyOptional({ description: 'Whether the web filter (VPN / content filter) is running' })
  @IsOptional()
  @IsBoolean()
  filterActive?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(512) pushToken?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30) appVersion?: string;
  @ApiPropertyOptional({ description: 'Rules version the device is enforcing' })
  @IsOptional()
  @IsInt()
  rulesVersion?: number;
}

export class DeviceEventDto {
  @ApiPropertyOptional({ description: 'Unique per device; makes re-sending a batch safe' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  clientId?: string;
  @IsEnum(EventType) type: EventType;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) domain?: string;
  @ApiPropertyOptional({ description: 'Blocklist category for site_blocked, e.g. adult, gambling, custom' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  category?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) appId?: string;
  @ApiPropertyOptional({ description: 'Extra details, e.g. { kind: "vpn_off" } for tamper, { label } for apps' })
  @IsOptional()
  @IsObject()
  meta?: Record<string, unknown>;
  @IsDateString() occurredAt: string;
}

export class EventsBatchDto {
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => DeviceEventDto)
  events: DeviceEventDto[];
}

export class AppUsageDto {
  @IsString() @Length(1, 255) appId: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100) label?: string;
  @ApiPropertyOptional({ enum: AppCategory }) @IsOptional() @IsEnum(AppCategory) category?: AppCategory;
  @IsInt() @Min(0) @Max(1440) minutes: number;
}

export class UsageReportDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) date: string;
  /** Totals for the whole day so far (not increments); the server keeps the latest value. */
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => AppUsageDto)
  apps: AppUsageDto[];
}

export class DeviceRequestDto {
  @IsEnum(RequestType) type: RequestType;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(5) @Max(240) minutes?: number;
  @ApiPropertyOptional({ description: 'App id or website for unblock requests' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  target?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) note?: string;
}

export class AckCommandsDto {
  @IsArray() @ArrayMaxSize(100) @IsUUID('all', { each: true }) ids: string[];
}

export class InstalledAppDto {
  @IsString() @Length(1, 255) appId: string;
  @IsString() @MaxLength(100) label: string;
  @IsEnum(AppCategory) category: AppCategory;
}

export class AppsReportDto {
  @IsArray()
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => InstalledAppDto)
  apps: InstalledAppDto[];
}
