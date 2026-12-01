import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Device, UserRole } from '../database/entities';

export interface ParentPrincipal {
  userId: string;
  role: UserRole;
}

export interface ParentTokenPayload {
  sub: string;
  role: UserRole;
  typ: 'parent';
}

export interface DeviceTokenPayload {
  sub: string; // device id
  child: string;
  typ: 'device';
}

function bearer(req: { headers: Record<string, string | string[] | undefined> }): string {
  const header = req.headers['authorization'];
  const value = Array.isArray(header) ? header[0] : header;
  if (!value?.startsWith('Bearer ')) throw new UnauthorizedException('Missing bearer token');
  return value.slice(7);
}

@Injectable()
export class ParentAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    let payload: ParentTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<ParentTokenPayload>(bearer(req), {
        secret: this.config.get<string>('jwt.secret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
    if (payload.typ !== 'parent') throw new UnauthorizedException('Wrong token type');
    req.parent = { userId: payload.sub, role: payload.role } satisfies ParentPrincipal;
    return true;
  }
}

/**
 * Device tokens don't expire (a child's phone must keep working offline), so every request
 * checks the device still exists and hasn't been unpaired.
 */
@Injectable()
export class DeviceAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    let payload: DeviceTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<DeviceTokenPayload>(bearer(req), {
        secret: this.config.get<string>('jwt.deviceSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid device token');
    }
    if (payload.typ !== 'device') throw new UnauthorizedException('Wrong token type');
    const device = await this.devices.findOne({
      where: { id: payload.sub, revokedAt: IsNull() },
      relations: { child: { family: true } },
    });
    if (!device) throw new UnauthorizedException('Device is not paired');
    req.device = device;
    return true;
  }
}

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (!roles?.length) return true;
    const parent: ParentPrincipal | undefined = ctx.switchToHttp().getRequest().parent;
    if (!parent || !roles.includes(parent.role)) throw new ForbiddenException('Insufficient role');
    return true;
  }
}

export const CurrentParent = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): ParentPrincipal => ctx.switchToHttp().getRequest().parent,
);

export const CurrentDevice = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Device => ctx.switchToHttp().getRequest().device,
);
