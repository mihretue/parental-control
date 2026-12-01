import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { AppCategory, WebCategory } from '../database/entities';

export class ScheduleDto {
  @IsString() @Length(1, 40) id: string;
  @IsString() @Length(1, 60) name: string;
  @IsArray() @ArrayMaxSize(7) @IsInt({ each: true }) days: number[];
  @IsString() start: string;
  @IsString() end: string;
  @IsOptional() @IsArray() @ArrayMaxSize(100) @IsString({ each: true }) allowedApps?: string[];
}

export class AppRuleDto {
  @IsString() @Length(1, 255) appId: string;
  @IsOptional() @IsString() @MaxLength(100) label?: string;
  @IsIn(['block', 'allow', 'limit']) mode: 'block' | 'allow' | 'limit';
  @ValidateIf((o) => o.mode === 'limit') @IsInt() @Min(1) @Max(1440) dailyLimitMinutes?: number;
}

export class CategoryLimitDto {
  @IsEnum(AppCategory) category: AppCategory;
  @IsInt() @Min(1) @Max(1440) dailyLimitMinutes: number;
}

/** Every field is optional: send only what changes. Arrays replace the whole list. */
export class UpdateRulesDto {
  @ApiPropertyOptional({ nullable: true, description: 'Device-wide daily limit in minutes; null = none' })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(0)
  @Max(1440)
  dailyLimitMinutes?: number | null;

  @ApiPropertyOptional({ type: [ScheduleDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ScheduleDto)
  schedules?: ScheduleDto[];

  @ApiPropertyOptional({ type: [AppRuleDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => AppRuleDto)
  appRules?: AppRuleDto[];

  @ApiPropertyOptional({ type: [CategoryLimitDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => CategoryLimitDto)
  categoryLimits?: CategoryLimitDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  alwaysAllowedApps?: string[];

  @ApiPropertyOptional() @IsOptional() @IsBoolean() blockAdult?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() blockGambling?: boolean;

  @ApiPropertyOptional({ enum: WebCategory, isArray: true })
  @IsOptional()
  @IsArray()
  @IsEnum(WebCategory, { each: true })
  extraBlockedCategories?: WebCategory[];

  @ApiPropertyOptional() @IsOptional() @IsBoolean() safeSearch?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  customBlockedDomains?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  customAllowedDomains?: string[];

  @ApiPropertyOptional({ enum: WebCategory, isArray: true })
  @IsOptional()
  @IsArray()
  @IsEnum(WebCategory, { each: true })
  alertCategories?: WebCategory[];
}
