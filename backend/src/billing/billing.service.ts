import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomInt } from 'crypto';
import { DataSource, IsNull, Repository } from 'typeorm';
import { ActivationCode, BillingEvent, Family, Plan, PlanSource } from '../database/entities';
import { effectivePlan } from './entitlements';

export const TRIAL_DAYS = 7;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I

/** Subset of a RevenueCat webhook body we rely on. */
export interface RevenueCatWebhook {
  event: {
    id: string;
    type: string;
    app_user_id: string;
    original_app_user_id?: string;
    expiration_at_ms?: number | null;
    entitlement_ids?: string[] | null;
  };
}

const GRANTING_EVENTS = new Set([
  'INITIAL_PURCHASE',
  'RENEWAL',
  'PRODUCT_CHANGE',
  'UNCANCELLATION',
  'NON_RENEWING_PURCHASE',
  'SUBSCRIPTION_EXTENDED',
  'TEMPORARY_ENTITLEMENT_GRANT',
]);

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly dataSource: DataSource,
    @InjectRepository(Family) private readonly families: Repository<Family>,
    @InjectRepository(ActivationCode) private readonly codes: Repository<ActivationCode>,
    @InjectRepository(BillingEvent) private readonly events: Repository<BillingEvent>,
  ) {}

  /** Premium days stack on top of time already paid for. */
  private extend(family: Family, days: number, source: PlanSource): Family {
    const now = new Date();
    const base =
      effectivePlan(family, now) === Plan.Premium && family.planExpiresAt && family.planExpiresAt > now
        ? family.planExpiresAt
        : now;
    family.plan = Plan.Premium;
    family.planExpiresAt = new Date(base.getTime() + days * 86_400_000);
    family.planSource = source;
    return family;
  }

  async startTrial(family: Family) {
    if (family.trialUsed) throw new ConflictException('The free trial was already used');
    if (effectivePlan(family) === Plan.Premium) throw new ConflictException('Premium is already active');
    family.trialUsed = true;
    return this.families.save(this.extend(family, TRIAL_DAYS, PlanSource.Trial));
  }

  async redeem(family: Family, rawCode: string) {
    const code = rawCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    const formatted = code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : rawCode.trim().toUpperCase();
    return this.dataSource.transaction(async (em) => {
      const claimed = await em.update(
        ActivationCode,
        { code: formatted, redeemedAt: IsNull() },
        { redeemedAt: new Date(), redeemedByFamilyId: family.id },
      );
      if (!claimed.affected) throw new NotFoundException('Code is wrong or already used');
      const ac = await em.findOneByOrFail(ActivationCode, { code: formatted });
      const fresh = await em.findOneByOrFail(Family, { id: family.id });
      return em.save(this.extend(fresh, ac.days, PlanSource.Code));
    });
  }

  async generateCodes(count: number, days: number, batch?: string): Promise<string[]> {
    const out = new Set<string>();
    while (out.size < count) {
      const raw = Array.from({ length: 8 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
      out.add(`${raw.slice(0, 4)}-${raw.slice(4)}`);
    }
    const codes = [...out];
    await this.codes
      .createQueryBuilder()
      .insert()
      .values(codes.map((code) => ({ code, days, batch: batch ?? null })))
      .orIgnore()
      .execute();
    return codes;
  }

  async grantByAdmin(familyId: string, days: number) {
    const family = await this.families.findOneBy({ id: familyId });
    if (!family) throw new NotFoundException('Family not found');
    return this.families.save(this.extend(family, days, PlanSource.Web));
  }

  /**
   * RevenueCat → our plan. The app logs in to RevenueCat with appUserID = family id,
   * so `app_user_id` tells us which family paid. Duplicate deliveries are ignored.
   */
  async handleRevenueCat(body: RevenueCatWebhook) {
    const ev = body.event;
    const seen = await this.events.findOne({ where: { externalId: ev.id } });
    if (seen) return { ok: true, duplicate: true };

    const familyId = [ev.app_user_id, ev.original_app_user_id].find((id) => id && /^[0-9a-f-]{36}$/i.test(id));
    const family = familyId ? await this.families.findOneBy({ id: familyId }) : null;
    await this.events.save(
      this.events.create({
        externalId: ev.id,
        provider: 'revenuecat',
        type: ev.type,
        familyId: family?.id ?? null,
        payload: body as never,
      }),
    );
    if (!family) {
      this.logger.warn(`RevenueCat event ${ev.id} for unknown user ${ev.app_user_id}`);
      return { ok: true, matched: false };
    }

    const entitlement = this.config.get<string>('billing.premiumEntitlementId')!;
    const coversPremium = !ev.entitlement_ids?.length || ev.entitlement_ids.includes(entitlement);
    if (GRANTING_EVENTS.has(ev.type) && coversPremium) {
      family.plan = Plan.Premium;
      family.planSource = PlanSource.Store;
      family.planExpiresAt = ev.expiration_at_ms ? new Date(ev.expiration_at_ms) : null;
      await this.families.save(family);
    } else if (ev.type === 'EXPIRATION' && family.planSource === PlanSource.Store) {
      family.plan = Plan.Free;
      family.planExpiresAt = null;
      family.planSource = null;
      await this.families.save(family);
    }
    // CANCELLATION and BILLING_ISSUE: keep Premium until the paid period ends.
    return { ok: true, matched: true, plan: effectivePlan(family) };
  }
}
