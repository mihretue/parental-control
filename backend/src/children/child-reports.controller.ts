import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { ApiPropertyOptional, ApiQuery } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentParent, ParentAuthGuard, ParentPrincipal } from '../auth/guards';
import { FamilyAccessService } from '../families/family-access.service';
import { ChildReportsService } from './child-reports.service';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

class UsageQuery {
  @ApiPropertyOptional({ example: '2026-11-25' }) @IsOptional() @Matches(DATE) from?: string;
  @ApiPropertyOptional({ example: '2026-12-01' }) @IsOptional() @Matches(DATE) to?: string;
}

class PageQuery {
  @ApiPropertyOptional() @IsOptional() @IsDateString() before?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200) limit?: number;
}

@ApiTags('children')
@ApiBearerAuth()
@UseGuards(ParentAuthGuard)
@Controller('children')
export class ChildReportsController {
  constructor(
    private readonly access: FamilyAccessService,
    private readonly reports: ChildReportsService,
  ) {}

  @Get(':id/dashboard')
  async dashboard(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const ctx = await this.access.child(p.userId, id);
    return this.reports.dashboard(ctx, ctx.child);
  }

  @Get(':id/usage')
  async usage(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string, @Query() q: UsageQuery) {
    const ctx = await this.access.child(p.userId, id);
    return this.reports.usageReport(ctx, ctx.child, q.from, q.to);
  }

  @Get(':id/history')
  @ApiQuery({ name: 'before', required: false })
  async history(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string, @Query() q: PageQuery) {
    const ctx = await this.access.child(p.userId, id);
    return this.reports.browsingHistory(ctx, ctx.child, q.before ? new Date(q.before) : undefined, q.limit);
  }

  @Get(':id/blocked')
  async blocked(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string, @Query() q: PageQuery) {
    const ctx = await this.access.child(p.userId, id);
    return this.reports.blockedAttempts(ctx, ctx.child, q.before ? new Date(q.before) : undefined, q.limit);
  }

  @Get(':id/apps')
  async apps(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const { child } = await this.access.child(p.userId, id);
    return this.reports.installedApps(child);
  }
}
