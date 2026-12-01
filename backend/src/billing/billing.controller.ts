import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsEnum, IsString, Length } from 'class-validator';
import { timingSafeEqual } from 'crypto';
import { CurrentParent, ParentAuthGuard, ParentPrincipal } from '../auth/guards';
import { FamilyAccessService } from '../families/family-access.service';
import { BillingPeriod, User } from '../database/entities';
import { BillingService, RevenueCatWebhook } from './billing.service';
import { ChapaClient } from './chapa.client';
import { PaymentsService } from './payments.service';
import { effectivePlan, entitlementsFor } from './entitlements';

class RedeemDto {
  @IsString() @Length(8, 20) code: string;
}

class CheckoutDto {
  @IsEnum(BillingPeriod) period: BillingPeriod;
}

const planView = (f: Parameters<typeof effectivePlan>[0] & { planExpiresAt: Date | null; planSource: unknown }) => ({
  plan: effectivePlan(f),
  planExpiresAt: f.planExpiresAt,
  planSource: f.planSource,
  entitlements: entitlementsFor(f),
});

@ApiTags('billing')
@Controller('billing')
export class BillingController {
  constructor(
    private readonly config: ConfigService,
    private readonly access: FamilyAccessService,
    private readonly billing: BillingService,
    private readonly payments: PaymentsService,
    private readonly chapa: ChapaClient,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  /** Web prices in ETB (Chapa). Store prices come from the App Store / Play Store via RevenueCat. */
  @Get('plans')
  plans() {
    return this.payments.plans();
  }

  @ApiBearerAuth()
  @UseGuards(ParentAuthGuard)
  @Post('chapa/checkout')
  async checkout(@CurrentParent() p: ParentPrincipal, @Body() dto: CheckoutDto) {
    const ctx = await this.access.forUser(p.userId);
    const user = await this.users.findOneByOrFail({ id: p.userId });
    return this.payments.checkout(ctx.family, user, dto.period);
  }

  @ApiBearerAuth()
  @UseGuards(ParentAuthGuard)
  @Get('payments/:txRef')
  async payment(@CurrentParent() p: ParentPrincipal, @Param('txRef') txRef: string) {
    const ctx = await this.access.forUser(p.userId);
    return this.payments.status(ctx.family.id, txRef);
  }

  /** Chapa redirects its callback here after a payment; the status is re-checked with Chapa. */
  @ApiExcludeEndpoint()
  @Get('chapa/callback')
  async chapaCallback(@Query('trx_ref') trxRef?: string, @Query('tx_ref') txRef?: string) {
    const ref = trxRef ?? txRef;
    if (!ref) return { ok: false };
    const payment = await this.payments.confirm(ref);
    return { ok: true, status: payment.status };
  }

  @ApiExcludeEndpoint()
  @Post('chapa/webhook')
  @HttpCode(200)
  async chapaWebhook(@Req() req: RawBodyRequest<Request>, @Body() body: { tx_ref?: string; trx_ref?: string }) {
    if (!this.chapa.verifyWebhook(req.rawBody, req.headers)) throw new UnauthorizedException();
    const ref = body.tx_ref ?? body.trx_ref;
    if (!ref) return { ok: true, ignored: true };
    try {
      const payment = await this.payments.confirm(ref);
      return { ok: true, status: payment.status };
    } catch (err) {
      // Payments made outside this app (other products on the same Chapa account) are ignored.
      if (err instanceof NotFoundException) return { ok: true, ignored: true };
      throw err;
    }
  }

  @ApiBearerAuth()
  @UseGuards(ParentAuthGuard)
  @Post('trial')
  @HttpCode(200)
  async trial(@CurrentParent() p: ParentPrincipal) {
    const ctx = await this.access.forUser(p.userId);
    this.access.requireOwner(ctx);
    return planView(await this.billing.startTrial(ctx.family));
  }

  @ApiBearerAuth()
  @UseGuards(ParentAuthGuard)
  @Post('redeem')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async redeem(@CurrentParent() p: ParentPrincipal, @Body() dto: RedeemDto) {
    const ctx = await this.access.forUser(p.userId);
    return planView(await this.billing.redeem(ctx.family, dto.code));
  }

  /** Configure in RevenueCat with the Authorization header set to REVENUECAT_WEBHOOK_SECRET. */
  @ApiExcludeEndpoint()
  @Post('revenuecat/webhook')
  @HttpCode(200)
  async revenueCat(@Headers('authorization') auth: string | undefined, @Body() body: RevenueCatWebhook) {
    const secret = this.config.get<string>('billing.revenueCatWebhookSecret');
    const given = Buffer.from(auth?.replace(/^Bearer /, '') ?? '');
    const expected = Buffer.from(secret ?? '');
    if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new UnauthorizedException();
    }
    return this.billing.handleRevenueCat(body);
  }
}
