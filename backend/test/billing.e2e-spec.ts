import { api, createTestContext, TestContext } from './support';
import { User, UserRole } from '../src/database/entities';

describe('Billing and admin', () => {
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
});
