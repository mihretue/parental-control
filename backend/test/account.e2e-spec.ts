import { api, createTestContext, TestContext } from './support';

describe('Accounts, children and pairing', () => {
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
  });

  afterAll(() => ctx.close());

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

  it('keeps families apart', async () => {
    const other = await signUp('0933000000', 'Other parent');
    await http
      .get(api(`/children/${childId}/dashboard`))
      .set({ Authorization: `Bearer ${other.accessToken}` })
      .expect(404);
  });

  it('stops working on the phone once the parent unpairs it', async () => {
    await http
      .delete(api(`/children/devices/${deviceId}`))
      .set(parent())
      .expect(200);
    await http.get(api('/device/config')).set(device()).expect(401);
  });
});
