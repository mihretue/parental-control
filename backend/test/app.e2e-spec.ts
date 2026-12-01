/**
 * Full flow against a real PostgreSQL database (DB_NAME, default guardian_test):
 * parent sign-up → child → pairing → device config → rules → alerts → requests → billing.
 */
process.env.NODE_ENV = 'test';
process.env.DB_NAME = process.env.DB_NAME ?? 'guardian_test';
process.env.REVENUECAT_WEBHOOK_SECRET = 'rc-test-secret';
process.env.OTP_EXPOSE = 'true';
process.env.OTP_RESEND_COOLDOWN_SECONDS = '0';
process.env.CHAPA_SECRET_KEY = 'CHASECK_TEST-x';
process.env.CHAPA_WEBHOOK_SECRET = 'chapa-webhook-secret';
process.env.PRICE_MONTHLY_ETB = '150';

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createHmac } from 'crypto';
import request from 'supertest';
import { ChapaClient } from '../src/billing/chapa.client';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { User, UserRole } from '../src/database/entities';
import { configureApp } from '../src/main';

describe('Parental control API (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let http: ReturnType<typeof request>;

  let parentToken: string;
  let childId: string;
  let deviceToken: string;
  let deviceId: string;

  const parent = () => ({ Authorization: `Bearer ${parentToken}` });
  const device = () => ({ Authorization: `Bearer ${deviceToken}` });
  const api = (path: string) => `/api/v1${path}`;

  async function signUp(phone: string, name: string) {
    const req = await http.post(api('/auth/otp/request')).send({ phone }).expect(200);
    const res = await http.post(api('/auth/otp/verify')).send({ phone, code: req.body.devCode, name }).expect(200);
    return res.body as { accessToken: string; isNew: boolean; user: { id: string } };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    configureApp(app);
    await app.init();
    db = app.get(DataSource);
    await db.dropDatabase();
    await db.runMigrations();
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    await app.close();
  });

  it('signs a parent up with a phone OTP and creates their family', async () => {
    const res = await signUp('0911223344', 'Mihretu');
    expect(res.isNew).toBe(true);
    parentToken = res.accessToken;

    const family = await http.get(api('/family')).set(parent()).expect(200);
    expect(family.body.effectivePlan).toBe('free');
    expect(family.body.timezone).toBe('Africa/Addis_Ababa');

    // Logging in again reuses the account.
    const again = await signUp('+251911223344', 'Ignored');
    expect(again.isNew).toBe(false);
  });

  it('rejects a wrong OTP', async () => {
    await http.post(api('/auth/otp/request')).send({ email: 'x@example.com' }).expect(200);
    await http.post(api('/auth/otp/verify')).send({ email: 'x@example.com', code: '000000' }).expect(401);
  });

  it('adds a child; Free allows only one', async () => {
    const res = await http.post(api('/children')).set(parent()).send({ name: 'Abel', birthYear: 2014 }).expect(201);
    childId = res.body.id;
    const second = await http.post(api('/children')).set(parent()).send({ name: 'Sara' }).expect(402);
    expect(second.body.code).toBe('PREMIUM_REQUIRED');
  });

  it('pairs the child phone with a one-time code', async () => {
    const code = await http
      .post(api(`/children/${childId}/pairing-code`))
      .set(parent())
      .expect(201);
    expect(code.body.code).toMatch(/^\d{6}$/);

    const paired = await http
      .post(api('/device/pair'))
      .send({ code: code.body.code, platform: 'android', model: 'Galaxy A14', pushToken: 'device-push-token-123' })
      .expect(200);
    deviceToken = paired.body.deviceToken;
    deviceId = paired.body.deviceId;
    expect(paired.body.child.name).toBe('Abel');
    expect(paired.body.config.rules.web.blockedCategories).toEqual(['adult', 'gambling']);
    expect(paired.body.config.rules.web.safeSearch).toBe(true);

    // The code can't be used twice.
    await http.post(api('/device/pair')).send({ code: code.body.code, platform: 'android' }).expect(404);
  });

  it('applies rule changes and enforces Free limits', async () => {
    await http
      .patch(api(`/children/${childId}/rules`))
      .set(parent())
      .send({
        dailyLimitMinutes: 180,
        schedules: [{ id: 'bed', name: 'Bedtime', days: [0, 1, 2, 3, 4, 5, 6], start: '21:00', end: '06:00' }],
        customBlockedDomains: ['https://www.Bet-Site.et/home'],
      })
      .expect(200);

    const tooMany = await http
      .patch(api(`/children/${childId}/rules`))
      .set(parent())
      .send({ appRules: [{ appId: 'org.telegram.messenger', mode: 'limit', dailyLimitMinutes: 60 }] })
      .expect(402);
    expect(tooMany.body.feature).toBe('per_app_limits');

    await http
      .patch(api(`/children/${childId}/rules`))
      .set(parent())
      .send({ schedules: [{ id: 'x', name: 'Bad', days: [9], start: '21:00', end: '06:00' }] })
      .expect(400);

    const config = await http.get(api('/device/config')).set(device()).expect(200);
    expect(config.body.rules.dailyLimitMinutes).toBe(180);
    expect(config.body.rules.web.customBlockedDomains).toEqual(['bet-site.et']);
    const sync = config.body.commands.find((c: { type: string }) => c.type === 'sync_rules');
    expect(sync).toBeDefined();
    await http
      .post(api('/device/commands/ack'))
      .set(device())
      .send({ ids: [sync.id] })
      .expect(200);
  });

  it('queues lock / unlock for the phone, latest wins', async () => {
    await http
      .post(api(`/children/${childId}/lock`))
      .set(parent())
      .expect(200);
    await http
      .post(api(`/children/${childId}/unlock`))
      .set(parent())
      .expect(200);
    const config = await http.get(api('/device/config')).set(device()).expect(200);
    const types = config.body.commands.map((c: { type: string }) => c.type);
    expect(types).toEqual(['unlock']);
    await http
      .post(api('/device/commands/ack'))
      .set(device())
      .send({ ids: config.body.commands.map((c: { id: string }) => c.id) });
  });

  it('does not alert Free families about blocked sites, and drops visits', async () => {
    const res = await http
      .post(api('/device/events'))
      .set(device())
      .send({
        events: [
          {
            type: 'site_blocked',
            domain: 'adult.example.com',
            category: 'adult',
            occurredAt: new Date().toISOString(),
          },
          { type: 'site_visit', domain: 'wikipedia.org', occurredAt: new Date().toISOString() },
        ],
      })
      .expect(200);
    expect(res.body).toEqual({ accepted: 1, alerts: 0 });
    await http
      .get(api(`/children/${childId}/history`))
      .set(parent())
      .expect(402);
  });

  it('starts the 7-day trial once', async () => {
    const res = await http.post(api('/billing/trial')).set(parent()).expect(200);
    expect(res.body.plan).toBe('premium');
    await http.post(api('/billing/trial')).set(parent()).expect(409);
  });

  it('alerts on adult/gambling attempts and groups repeats into one alert', async () => {
    const now = Date.now();
    const events = Array.from({ length: 6 }, (_, i) => ({
      clientId: `blk-${i}`,
      type: 'site_blocked',
      domain: i % 2 ? 'casino.example.com' : 'bet.example.com',
      category: 'gambling',
      occurredAt: new Date(now - (6 - i) * 30_000).toISOString(),
    }));
    const first = await http.post(api('/device/events')).set(device()).send({ events }).expect(200);
    expect(first.body.accepted).toBe(6);

    // Re-sending the same batch is ignored.
    const again = await http.post(api('/device/events')).set(device()).send({ events }).expect(200);
    expect(again.body.accepted).toBe(0);

    const alerts = await http.get(api('/alerts')).set(parent()).query({ childId }).expect(200);
    const gambling = alerts.body.filter(
      (a: { type: string; category: string }) => a.type === 'blocked_site' && a.category === 'gambling',
    );
    expect(gambling).toHaveLength(1);
    expect(gambling[0].count).toBe(6);
    expect(gambling[0].title).toBe('Abel tried to open a gambling site 6 times');
    expect(gambling[0].data.domains.sort()).toEqual(['bet.example.com', 'casino.example.com']);

    // Non-alerting categories are still blocked but stay silent.
    const quiet = await http
      .post(api('/device/events'))
      .set(device())
      .send({
        events: [
          {
            type: 'site_blocked',
            domain: 'custom.example.com',
            category: 'custom',
            occurredAt: new Date().toISOString(),
          },
        ],
      })
      .expect(200);
    expect(quiet.body.alerts).toBe(0);

    const blocked = await http
      .get(api(`/children/${childId}/blocked`))
      .set(parent())
      .expect(200);
    expect(blocked.body.items.length).toBeGreaterThanOrEqual(7);
  });

  it('raises a tamper alert when the filter is switched off', async () => {
    const hb = await http
      .post(api('/device/heartbeat'))
      .set(device())
      .send({ batteryLevel: 64, filterActive: false, rulesVersion: 1 })
      .expect(200);
    expect(hb.body.rulesStale).toBe(true);
    const alerts = await http.get(api('/alerts')).set(parent()).query({ unread: true }).expect(200);
    expect(
      alerts.body.some((a: { type: string; category: string }) => a.type === 'tamper' && a.category === 'vpn_off'),
    ).toBe(true);
    // Back on: no new alert.
    await http.post(api('/device/heartbeat')).set(device()).send({ filterActive: true }).expect(200);
  });

  it('stores browsing history on Premium', async () => {
    await http
      .post(api('/device/events'))
      .set(device())
      .send({
        events: [
          { type: 'site_visit', domain: 'https://www.wikipedia.org/wiki/Addis', occurredAt: new Date().toISOString() },
        ],
      })
      .expect(200);
    const history = await http
      .get(api(`/children/${childId}/history`))
      .set(parent())
      .expect(200);
    expect(history.body.items[0].domain).toBe('wikipedia.org');
  });

  it('records usage and shows it on the dashboard', async () => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa' }).format(new Date());
    await http
      .post(api('/device/usage'))
      .set(device())
      .send({
        date: today,
        apps: [
          { appId: 'org.telegram.messenger', label: 'Telegram', category: 'messaging', minutes: 95 },
          { appId: 'com.google.android.youtube', label: 'YouTube', category: 'video', minutes: 40 },
        ],
      })
      .expect(200);
    // A later report replaces the day's totals.
    await http
      .post(api('/device/usage'))
      .set(device())
      .send({
        date: today,
        apps: [{ appId: 'org.telegram.messenger', label: 'Telegram', category: 'messaging', minutes: 110 }],
      })
      .expect(200);

    const dash = await http
      .get(api(`/children/${childId}/dashboard`))
      .set(parent())
      .expect(200);
    expect(dash.body.usedMinutes).toBe(150);
    expect(dash.body.limitMinutes).toBe(180);
    expect(dash.body.topApps[0]).toMatchObject({ label: 'Telegram', minutes: 110 });
    expect(dash.body.devices[0]).toMatchObject({ batteryLevel: 64, online: true, filterActive: true });
  });

  it('lets the child ask for more time and the parent approve it', async () => {
    const req = await http
      .post(api('/device/requests'))
      .set(device())
      .send({ type: 'more_time', minutes: 30, note: 'Homework video' })
      .expect(201);
    const pending = await http.get(api('/requests')).set(parent()).query({ status: 'pending' }).expect(200);
    expect(pending.body).toHaveLength(1);

    await http
      .post(api(`/requests/${req.body.id}/approve`))
      .set(parent())
      .send({ minutes: 20 })
      .expect(200);
    await http
      .post(api(`/requests/${req.body.id}/deny`))
      .set(parent())
      .expect(409);

    const dash = await http
      .get(api(`/children/${childId}/dashboard`))
      .set(parent())
      .expect(200);
    expect(dash.body.limitMinutes).toBe(200);
    expect(dash.body.bonusMinutesToday).toBe(20);

    const config = await http.get(api('/device/config')).set(device()).expect(200);
    expect(config.body.rules.bonusMinutesToday).toBe(20);
    expect(config.body.commands.some((c: { type: string }) => c.type === 'add_time')).toBe(true);
  });

  it('approving an unblock request adds the site to the allow list', async () => {
    const req = await http
      .post(api('/device/requests'))
      .set(device())
      .send({ type: 'unblock_site', target: 'bet-site.et' })
      .expect(201);
    await http
      .post(api(`/requests/${req.body.id}/approve`))
      .set(parent())
      .expect(200);
    const rules = await http
      .get(api(`/children/${childId}/rules`))
      .set(parent())
      .expect(200);
    expect(rules.body.rules.customAllowedDomains).toContain('bet-site.et');
    expect(rules.body.rules.customBlockedDomains).not.toContain('bet-site.et');
  });

  it('marks alerts read', async () => {
    const res = await http.post(api('/alerts/read')).set(parent()).send({}).expect(200);
    expect(res.body.updated).toBeGreaterThan(0);
    const unread = await http.get(api('/alerts')).set(parent()).query({ unread: true }).expect(200);
    expect(unread.body).toHaveLength(0);
  });

  it('lets an admin manage blocklists; devices download them with ETags', async () => {
    const admin = await signUp('0922000000', 'Admin');
    await db.getRepository(User).update({ id: admin.user.id }, { role: UserRole.Admin });
    const adminToken = (await signUp('0922000000', 'Admin')).accessToken;

    await http
      .post(api('/admin/blocklists/gambling'))
      .set(parent())
      .send({ domains: ['x.com'] })
      .expect(403);
    const added = await http
      .post(api('/admin/blocklists/gambling'))
      .set({ Authorization: `Bearer ${adminToken}` })
      .send({ domains: ['betika.et', 'www.Betika.et', 'not a domain', 'sportpesa.et'], source: 'local' })
      .expect(201);
    expect(added.body).toMatchObject({ added: 2, skipped: 1, version: 1 });

    const list = await http.get(api('/device/blocklists/gambling')).set(device()).expect(200);
    expect(list.text.split('\n')).toEqual(['betika.et', 'sportpesa.et']);
    expect(list.headers['x-blocklist-version']).toBe('1');
    await http
      .get(api('/device/blocklists/gambling'))
      .set(device())
      .set('If-None-Match', list.headers.etag)
      .expect(304);

    const config = await http.get(api('/device/config')).set(device()).expect(200);
    expect(config.body.blocklistVersions.gambling).toBe(1);

    const codes = await http
      .post(api('/admin/activation-codes'))
      .set({ Authorization: `Bearer ${adminToken}` })
      .send({ count: 2, days: 30, batch: 'test' })
      .expect(201);
    expect(codes.body.codes).toHaveLength(2);
    const before = (await http.get(api('/family')).set(parent())).body.planExpiresAt;
    const redeemed = await http
      .post(api('/billing/redeem'))
      .set(parent())
      .send({ code: codes.body.codes[0].replace('-', '').toLowerCase() })
      .expect(200);
    // 30 days stack on top of the remaining trial.
    expect(new Date(redeemed.body.planExpiresAt).getTime() - new Date(before).getTime()).toBeCloseTo(
      30 * 86_400_000,
      -4,
    );
    await http.post(api('/billing/redeem')).set(parent()).send({ code: codes.body.codes[0] }).expect(404);
  });

  it('applies RevenueCat webhooks once, with the shared secret', async () => {
    const familyId = (await http.get(api('/family')).set(parent())).body.id;
    const body = {
      event: { id: 'evt-1', type: 'EXPIRATION', app_user_id: familyId, entitlement_ids: ['premium'] },
    };
    await http.post(api('/billing/revenuecat/webhook')).send(body).expect(401);
    // The family is on a code-based plan, so a store EXPIRATION doesn't touch it.
    const res = await http
      .post(api('/billing/revenuecat/webhook'))
      .set('Authorization', 'Bearer rc-test-secret')
      .send(body)
      .expect(200);
    expect(res.body.plan).toBe('premium');

    const expiry = Date.now() + 30 * 86_400_000;
    const purchase = {
      event: {
        id: 'evt-2',
        type: 'INITIAL_PURCHASE',
        app_user_id: familyId,
        expiration_at_ms: expiry,
        entitlement_ids: ['premium'],
      },
    };
    await http
      .post(api('/billing/revenuecat/webhook'))
      .set('Authorization', 'Bearer rc-test-secret')
      .send(purchase)
      .expect(200);
    const dup = await http
      .post(api('/billing/revenuecat/webhook'))
      .set('Authorization', 'Bearer rc-test-secret')
      .send(purchase)
      .expect(200);
    expect(dup.body.duplicate).toBe(true);
    const family = await http.get(api('/family')).set(parent()).expect(200);
    expect(family.body.planSource).toBe('store');
  });

  it('still lets a downgraded family edit rules that keep Premium-only settings', async () => {
    await http
      .patch(api(`/children/${childId}/rules`))
      .set(parent())
      .send({
        schedules: [
          { id: 'bed', name: 'Bedtime', days: [0, 1, 2, 3, 4, 5, 6], start: '21:00', end: '06:00' },
          { id: 'school', name: 'School', days: [1, 2, 3, 4, 5], start: '08:00', end: '15:00' },
        ],
      })
      .expect(200);
    const familyId = (await http.get(api('/family')).set(parent())).body.id;
    await db.query(`UPDATE families SET "planExpiresAt" = now() - interval '1 day' WHERE id = $1`, [familyId]);

    await http
      .patch(api(`/children/${childId}/rules`))
      .set(parent())
      .send({ dailyLimitMinutes: 120 })
      .expect(200);
    const res = await http
      .get(api(`/children/${childId}/rules`))
      .set(parent())
      .expect(200);
    expect(res.body.rules.schedules).toHaveLength(2);
    expect(res.body.effective.schedules.map((s: { id: string }) => s.id)).toEqual(['bed']);
    expect(res.body.effective.web.blockedCategories).toEqual(['adult', 'gambling']);
  });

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

  it('lets the owner invite a co-parent who then sees the same children', async () => {
    const coParent = await signUp('0944000000', 'Selam');
    const co = { Authorization: `Bearer ${coParent.accessToken}` };
    const invite = await http.post(api('/family/invites')).set(parent()).expect(201);
    await http.post(api('/family/invites')).set(co).expect(402); // her own family is on Free

    const accepted = await http
      .post(api('/family/invites/accept'))
      .set(co)
      .send({ code: invite.body.code.toLowerCase() })
      .expect(200);
    expect(accepted.body.role).toBe('coparent');
    await http.post(api('/family/invites/accept')).set(co).send({ code: invite.body.code }).expect(404);

    const children = await http.get(api('/children')).set(co).expect(200);
    expect(children.body.map((c: { id: string }) => c.id)).toContain(childId);
    await http.post(api('/family/invites')).set(co).expect(403); // only the owner invites
    await http
      .delete(api(`/children/${childId}`))
      .set(co)
      .expect(403);

    const members = await http.get(api('/family/members')).set(parent()).expect(200);
    expect(members.body.map((m: { role: string }) => m.role)).toEqual(['owner', 'coparent']);

    // She leaves and gets her own empty family back.
    await http
      .delete(api(`/family/members/${coParent.user.id}`))
      .set(co)
      .expect(200);
    expect((await http.get(api('/children')).set(co).expect(200)).body).toEqual([]);
  });

  it('stops working on the phone once the parent unpairs it', async () => {
    await http
      .delete(api(`/children/devices/${deviceId}`))
      .set(parent())
      .expect(200);
    await http.get(api('/device/config')).set(device()).expect(401);
  });

  it('keeps families apart', async () => {
    const other = await signUp('0933000000', 'Other parent');
    await http
      .get(api(`/children/${childId}/dashboard`))
      .set({ Authorization: `Bearer ${other.accessToken}` })
      .expect(404);
  });
});
