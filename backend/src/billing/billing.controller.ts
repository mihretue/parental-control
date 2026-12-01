import { Body, Controller, Headers, HttpCode, Post, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsString, Length } from 'class-validator';
import { timingSafeEqual } from 'crypto';
import { CurrentParent, ParentAuthGuard, ParentPrincipal } from '../auth/guards';
import { FamilyAccessService } from '../families/family-access.service';
import { BillingService, RevenueCatWebhook } from './billing.service';
import { effectivePlan, entitlementsFor } from './entitlements';

class RedeemDto {
  @IsString() @Length(8, 20) code: string;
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
  ) {}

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
