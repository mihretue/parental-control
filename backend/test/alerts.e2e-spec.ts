import { api, createTestContext, TestContext } from './support';

describe('Events and alerts', () => {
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
  });

  afterAll(() => ctx.close());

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
      .send({ batteryLevel: 64, filterActive: false, rulesVersion: 0 })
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

  it('marks alerts read', async () => {
    const res = await http.post(api('/alerts/read')).set(parent()).send({}).expect(200);
    expect(res.body.updated).toBeGreaterThan(0);
    const unread = await http.get(api('/alerts')).set(parent()).query({ unread: true }).expect(200);
    expect(unread.body).toHaveLength(0);
  });
});
