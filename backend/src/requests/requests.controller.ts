import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { CurrentParent, ParentAuthGuard, ParentPrincipal } from '../auth/guards';
import { RequestStatus } from '../database/entities';
import { FamilyAccessService } from '../families/family-access.service';
import { RequestsService } from './requests.service';

class ListQuery {
  @ApiPropertyOptional({ enum: RequestStatus }) @IsOptional() @IsEnum(RequestStatus) status?: RequestStatus;
}

class ApproveDto {
  @ApiPropertyOptional({ description: 'Give a different number of minutes than asked' })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(240)
  minutes?: number;
}

@ApiTags('requests')
@ApiBearerAuth()
@UseGuards(ParentAuthGuard)
@Controller('requests')
export class RequestsController {
  constructor(
    private readonly access: FamilyAccessService,
    private readonly service: RequestsService,
  ) {}

  @Get()
  async list(@CurrentParent() p: ParentPrincipal, @Query() q: ListQuery) {
    return this.service.list(await this.access.forUser(p.userId), q.status);
  }

  @Post(':id/approve')
  @HttpCode(200)
  async approve(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ApproveDto) {
    return this.service.approve(await this.access.forUser(p.userId), id, p.userId, dto.minutes);
  }

  @Post(':id/deny')
  @HttpCode(200)
  async deny(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deny(await this.access.forUser(p.userId), id, p.userId);
  }
}
