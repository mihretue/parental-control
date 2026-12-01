import { api, createTestContext, TestContext } from './support';
import { createHmac } from 'crypto';
import { ChapaClient } from '../src/billing/chapa.client';

describe('Web payments (Chapa)', () => {
  let ctx: TestContext;
  let http: TestContext['http'];
  let db: TestContext['db'];
  let app: TestContext['app'];
  let parentToken = '';
  let childId = '';
  let deviceToken = '';
  let deviceId = '';
  const parent = () => ({ Authorization: `Bearer ${parentToken}` });
  const device = () => ({ Authorization: `Bearer ${deviceToken}` });
  const signUp = (phone: string, name: string) => ctx.signUp(phone, name);

  beforeAll(async () => {
    ctx = await createTestContext();
    ({ http, db, app } = ctx);
    const fam = await ctx.newFamily('0911223344', 'Mihretu');
    ({ token: parentToken, childId, deviceToken, deviceId } = fam);
    await ctx.startTrial(parentToken);
  });

  afterAll(() => ctx.close());

  it('sells Premium on the web through Chapa and grants it once', async () => {
    const chapa = app.get(ChapaClient);
    const init = jest
      .spyOn(chapa, 'initialize')
      .mockResolvedValue({ checkoutUrl: 'https://checkout.chapa.co/pay/abc' });
    const verify = jest.spyOn(chapa, 'verify');

    const plans = await http.get(api('/billing/plans')).expect(200);
    expect(plans.body[0]).toMatchObject({ period: 'monthly', amount: 150, currency: 'ETB' });

    const checkout = await http
      .post(api('/billing/chapa/checkout'))
      .set(parent())
      .send({ period: 'monthly' })
      .expect(201);
    expect(checkout.body.checkoutUrl).toBe('https://checkout.chapa.co/pay/abc');
    expect(init.mock.calls[0][0]).toMatchObject({ amount: '150.00', currency: 'ETB', phone_number: '0911223344' });
    const txRef = checkout.body.txRef;

    // Not paid yet.
    verify.mockResolvedValue({ status: 'pending', amount: '150', currency: 'ETB', tx_ref: txRef });
    expect(
      (
        await http
          .get(api(`/billing/payments/${txRef}`))
          .set(parent())
          .expect(200)
      ).body.status,
    ).toBe('pending');

    const before = new Date((await http.get(api('/family')).set(parent())).body.planExpiresAt).getTime();
    verify.mockResolvedValue({
      status: 'success',
      amount: '150.00',
      currency: 'ETB',
      tx_ref: txRef,
      method: 'telebirr',
    });
    const body = JSON.stringify({ event: 'charge.success', tx_ref: txRef, status: 'success' });

    await http
      .post(api('/billing/chapa/webhook'))
      .set('Content-Type', 'application/json')
      .set('x-chapa-signature', 'bad')
      .send(body)
      .expect(401);
    const sig = createHmac('sha256', 'chapa-webhook-secret').update(body).digest('hex');
    const hook = await http
      .post(api('/billing/chapa/webhook'))
      .set('Content-Type', 'application/json')
      .set('x-chapa-signature', sig)
      .send(body)
      .expect(200);
    expect(hook.body.status).toBe('paid');
    // Delivered again (or the callback fires too): no second extension.
    await http
      .post(api('/billing/chapa/webhook'))
      .set('Content-Type', 'application/json')
      .set('x-chapa-signature', sig)
      .send(body)
      .expect(200);
    await http.get(api('/billing/chapa/callback')).query({ trx_ref: txRef, status: 'success' }).expect(200);

    const family = (await http.get(api('/family')).set(parent())).body;
    expect(family.planSource).toBe('web');
    // Premium had lapsed in the previous test, so the 30 days count from now.
    expect(new Date(family.planExpiresAt).getTime() - Math.max(before, Date.now())).toBeCloseTo(30 * 86_400_000, -4);

    // Underpaid → failed, no Premium.
    const second = await http
      .post(api('/billing/chapa/checkout'))
      .set(parent())
      .send({ period: 'monthly' })
      .expect(201);
    verify.mockResolvedValue({ status: 'success', amount: '1.00', currency: 'ETB', tx_ref: second.body.txRef });
    expect((await http.get(api(`/billing/payments/${second.body.txRef}`)).set(parent())).body.status).toBe('failed');
    verify.mockRestore();
    init.mockRestore();
  });
});
