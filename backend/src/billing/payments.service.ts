import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { DataSource, Repository } from 'typeorm';
import { BillingPeriod, Family, Payment, PaymentStatus, Plan, PlanSource, User } from '../database/entities';
import { ChapaClient } from './chapa.client';
import { effectivePlan } from './entitlements';

const PERIOD_DAYS: Record<BillingPeriod, number> = {
  [BillingPeriod.Monthly]: 30,
  [BillingPeriod.Yearly]: 365,
};

/**
 * Premium bought on the web with Chapa (telebirr, CBE Birr, M-Pesa, cards).
 * Use this from the website: the app stores require their own billing for in-app purchases.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly dataSource: DataSource,
    private readonly chapa: ChapaClient,
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
  ) {}

  plans() {
    const prices = this.config.get<{ monthlyEtb: number; yearlyEtb: number }>('prices')!;
    return [
      { period: BillingPeriod.Monthly, days: PERIOD_DAYS.monthly, amount: prices.monthlyEtb, currency: 'ETB' },
      { period: BillingPeriod.Yearly, days: PERIOD_DAYS.yearly, amount: prices.yearlyEtb, currency: 'ETB' },
    ];
  }

  async checkout(family: Family, user: User, period: BillingPeriod) {
    const plan = this.plans().find((p) => p.period === period)!;
    const txRef = `pc-${Date.now().toString(36)}-${randomBytes(5).toString('hex')}`;
    const payment = await this.payments.save(
      this.payments.create({
        familyId: family.id,
        txRef,
        period,
        days: plan.days,
        amount: plan.amount.toFixed(2),
        currency: plan.currency,
      }),
    );
    const api = this.config.get<string>('publicApiUrl');
    const localPhone = user.phone?.startsWith('+251') ? `0${user.phone.slice(4)}` : undefined;
    const { checkoutUrl } = await this.chapa.initialize({
      amount: payment.amount,
      currency: payment.currency,
      tx_ref: txRef,
      first_name: user.name ?? undefined,
      email: user.email ?? undefined,
      phone_number: localPhone,
      callback_url: `${api}/api/v1/billing/chapa/callback`,
      return_url: `${this.config.get<string>('paymentReturnUrl')}?tx_ref=${txRef}`,
      customization: { title: 'Premium', description: `Premium for ${plan.days} days` },
    });
    payment.checkoutUrl = checkoutUrl;
    await this.payments.save(payment);
    return { txRef, checkoutUrl, amount: plan.amount, currency: plan.currency, days: plan.days };
  }

  async status(familyId: string, txRef: string) {
    const payment = await this.payments.findOne({ where: { txRef, familyId } });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status === PaymentStatus.Pending) return this.confirm(txRef);
    return payment;
  }

  /**
   * Ask Chapa for the real status and grant Premium once. Safe to call from the webhook,
   * the callback and the app's status polling at the same time.
   */
  async confirm(txRef: string): Promise<Payment> {
    const existing = await this.payments.findOne({ where: { txRef } });
    if (!existing) throw new NotFoundException('Payment not found');
    if (existing.status !== PaymentStatus.Pending) return existing;

    const data = await this.chapa.verify(txRef);
    if (data.status !== 'success') {
      if (data.status === 'failed') {
        await this.payments.update(
          { id: existing.id, status: PaymentStatus.Pending },
          { status: PaymentStatus.Failed },
        );
      }
      return (await this.payments.findOneBy({ id: existing.id }))!;
    }
    if (Number(data.amount) < Number(existing.amount) || data.currency !== existing.currency) {
      this.logger.error(
        `Payment ${txRef}: paid ${data.amount} ${data.currency}, expected ${existing.amount} ${existing.currency}`,
      );
      await this.payments.update({ id: existing.id }, { status: PaymentStatus.Failed });
      return (await this.payments.findOneBy({ id: existing.id }))!;
    }

    return this.dataSource.transaction(async (em) => {
      // Only the call that flips pending → paid extends Premium.
      const flipped = await em.update(
        Payment,
        { id: existing.id, status: PaymentStatus.Pending },
        { status: PaymentStatus.Paid, paidAt: new Date(), method: data.method ?? null },
      );
      if (flipped.affected) {
        const family = await em.findOneByOrFail(Family, { id: existing.familyId });
        const now = new Date();
        const base =
          effectivePlan(family, now) === Plan.Premium && family.planExpiresAt && family.planExpiresAt > now
            ? family.planExpiresAt
            : now;
        family.plan = Plan.Premium;
        family.planSource = PlanSource.Web;
        family.planExpiresAt = new Date(base.getTime() + existing.days * 86_400_000);
        await em.save(family);
      }
      return em.findOneByOrFail(Payment, { id: existing.id });
    });
  }
}
