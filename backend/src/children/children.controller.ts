import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { IsInt, IsOptional, IsString, IsUrl, Length, Max, Min } from 'class-validator';
import { Repository } from 'typeorm';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentParent, ParentAuthGuard, ParentPrincipal } from '../auth/guards';
import { FamilyAccessService } from '../families/family-access.service';
import { Child } from '../database/entities';
import { ChildrenService } from './children.service';

class CreateChildDto {
  @IsString() @Length(1, 100) name: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(2000) @Max(2100) birthYear?: number;
  @ApiPropertyOptional() @IsOptional() @IsUrl() avatarUrl?: string;
}

class UpdateChildDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(1, 100) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(2000) @Max(2100) birthYear?: number;
  @ApiPropertyOptional() @IsOptional() @IsUrl() avatarUrl?: string;
}

@ApiTags('children')
@ApiBearerAuth()
@UseGuards(ParentAuthGuard)
@Controller('children')
export class ChildrenController {
  constructor(
    private readonly access: FamilyAccessService,
    private readonly children: ChildrenService,
    @InjectRepository(Child) private readonly repo: Repository<Child>,
  ) {}

  @Get()
  async list(@CurrentParent() p: ParentPrincipal) {
    return this.children.list(await this.access.forUser(p.userId));
  }

  @Post()
  async create(@CurrentParent() p: ParentPrincipal, @Body() dto: CreateChildDto) {
    return this.children.create(await this.access.forUser(p.userId), dto);
  }

  @Patch(':id')
  async update(
    @CurrentParent() p: ParentPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateChildDto,
  ) {
    const { child } = await this.access.child(p.userId, id);
    Object.assign(child, dto);
    return this.repo.save(child);
  }

  @Delete(':id')
  async remove(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const ctx = await this.access.child(p.userId, id);
    this.access.requireOwner(ctx);
    await this.repo.delete({ id: ctx.child.id });
    return { ok: true };
  }

  // ------------------------------------------------------------ pairing & devices

  @Post(':id/pairing-code')
  async pairingCode(@CurrentParent() p: ParentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const ctx = await this.access.child(p.userId, id);
    return this.children.createPairingCode(ctx, ctx.child);
  }

  @Delete('devices/:deviceId')
  async unpair(@CurrentParent() p: ParentPrincipal, @Param('deviceId', ParseUUIDPipe) deviceId: string) {
    const { device } = await this.access.device(p.userId, deviceId);
    return this.children.unpair(device);
  }
}
