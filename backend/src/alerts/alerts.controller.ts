import { Body, Controller, Get, HttpCode, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { CurrentParent, ParentAuthGuard, ParentPrincipal } from '../auth/guards';
import { FamilyAccessService } from '../families/family-access.service';
import { AlertsQueryService } from './alerts-query.service';

class ListAlertsQuery {
  @ApiPropertyOptional() @IsOptional() @IsUUID() childId?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  unread?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsDateString() before?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
}

class MarkReadDto {
  @ApiPropertyOptional({ description: 'Omit to mark every alert read' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('all', { each: true })
  ids?: string[];
}

@ApiTags('alerts')
@ApiBearerAuth()
@UseGuards(ParentAuthGuard)
@Controller('alerts')
export class AlertsController {
  constructor(
    private readonly access: FamilyAccessService,
    private readonly alerts: AlertsQueryService,
  ) {}

  @Get()
  async list(@CurrentParent() p: ParentPrincipal, @Query() q: ListAlertsQuery) {
    const ctx = await this.access.forUser(p.userId);
    return this.alerts.list(ctx.family.id, {
      childId: q.childId,
      unreadOnly: q.unread,
      before: q.before ? new Date(q.before) : undefined,
      limit: q.limit ?? 30,
    });
  }

  @Post('read')
  @HttpCode(200)
  async markRead(@CurrentParent() p: ParentPrincipal, @Body() dto: MarkReadDto) {
    const ctx = await this.access.forUser(p.userId);
    return this.alerts.markRead(ctx.family.id, dto.ids);
  }
}
