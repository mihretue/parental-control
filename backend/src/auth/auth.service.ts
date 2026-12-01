import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { randomInt } from 'crypto';
import { DataSource, IsNull, MoreThan, Repository } from 'typeorm';
import { normalizeEmail, normalizePhone } from '../common/contact';
import { Family, FamilyMember, FamilyRole, Language, OtpCode, User } from '../database/entities';
import { OTP_SENDER, OtpSender } from '../notifications/otp-sender';
import { ParentTokenPayload } from './guards';

@Injectable()
export class AuthService {
  constructor(
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
    private readonly dataSource: DataSource,
    @InjectRepository(OtpCode) private readonly otps: Repository<OtpCode>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @Inject(OTP_SENDER) private readonly sender: OtpSender,
  ) {}

  private resolveTarget(input: { phone?: string; email?: string }): { target: string; kind: 'phone' | 'email' } {
    if (input.phone) {
      const phone = normalizePhone(input.phone);
      if (!phone) throw new BadRequestException('Invalid phone number');
      return { target: phone, kind: 'phone' };
    }
    if (input.email) {
      const email = normalizeEmail(input.email);
      if (!email) throw new BadRequestException('Invalid email');
      return { target: email, kind: 'email' };
    }
    throw new BadRequestException('Provide phone or email');
  }

  async requestOtp(input: { phone?: string; email?: string; language?: Language }) {
    const { target } = this.resolveTarget(input);
    const cooldownMs = this.config.get<number>('otp.resendCooldownSeconds')! * 1000;
    const recent =
      cooldownMs > 0 &&
      (await this.otps.findOne({ where: { target, createdAt: MoreThan(new Date(Date.now() - cooldownMs)) } }));
    if (recent)
      throw new HttpException('Please wait a minute before requesting a new code', HttpStatus.TOO_MANY_REQUESTS);

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const ttl = this.config.get<number>('otp.ttlSeconds')!;
    await this.otps.save(
      this.otps.create({ target, codeHash: await bcrypt.hash(code, 8), expiresAt: new Date(Date.now() + ttl * 1000) }),
    );
    try {
      await this.sender.send(target, code, input.language ?? Language.Amharic);
    } catch {
      throw new ServiceUnavailableException('Could not send the code. Try again shortly.');
    }
    return {
      sent: true,
      expiresInSeconds: ttl,
      ...(this.config.get<boolean>('otp.exposeInResponse') ? { devCode: code } : {}),
    };
  }

  async verifyOtp(input: { phone?: string; email?: string; code: string; name?: string; language?: Language }) {
    const { target, kind } = this.resolveTarget(input);
    const otp = await this.otps.findOne({
      where: { target, consumedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      order: { createdAt: 'DESC' },
    });
    const maxAttempts = this.config.get<number>('otp.maxAttempts')!;
    if (!otp || otp.attempts >= maxAttempts) throw new UnauthorizedException('Code expired. Request a new one.');

    otp.attempts += 1;
    const ok = await bcrypt.compare(input.code, otp.codeHash);
    if (ok) otp.consumedAt = new Date();
    await this.otps.save(otp);
    if (!ok) throw new UnauthorizedException('Wrong code');

    const { user, isNew } = await this.findOrCreateParent(target, kind, input.name, input.language);
    return { accessToken: await this.issueParentToken(user), user, isNew };
  }

  private async findOrCreateParent(
    target: string,
    kind: 'phone' | 'email',
    name?: string,
    language?: Language,
  ): Promise<{ user: User; isNew: boolean }> {
    const existing = await this.users.findOne({ where: kind === 'phone' ? { phone: target } : { email: target } });
    if (existing) return { user: existing, isNew: false };

    // A new parent gets their own family, as owner, in one transaction.
    const user = await this.dataSource.transaction(async (em) => {
      const created = await em.save(
        em.create(User, {
          phone: kind === 'phone' ? target : null,
          email: kind === 'email' ? target : null,
          name: name ?? null,
          language: language ?? Language.Amharic,
        }),
      );
      const family = await em.save(
        em.create(Family, {
          name: name ? `${name}'s family` : 'My family',
          timezone: this.config.get<string>('defaultTimezone')!,
        }),
      );
      await em.save(em.create(FamilyMember, { familyId: family.id, userId: created.id, role: FamilyRole.Owner }));
      return created;
    });
    return { user, isNew: true };
  }

  issueParentToken(user: Pick<User, 'id' | 'role'>): Promise<string> {
    const payload: ParentTokenPayload = { sub: user.id, role: user.role, typ: 'parent' };
    return this.jwt.signAsync(payload, {
      secret: this.config.get<string>('jwt.secret'),
      expiresIn: this.config.get<string>('jwt.parentTtl') as never,
    });
  }
}
