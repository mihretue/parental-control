import { api, createTestContext, TestContext } from './support';

describe('Usage and child requests', () => {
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
    await http
      .patch(api(`/children/${childId}/rules`))
      .set(parent())
      .send({ dailyLimitMinutes: 180, customBlockedDomains: ['bet-site.et'] })
      .expect(200);
    await http.post(api('/device/heartbeat')).set(device()).send({ batteryLevel: 64, filterActive: true }).expect(200);
  });

  afterAll(() => ctx.close());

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

  it('lists the apps installed on the child phone for the app picker', async () => {
    await http
      .post(api('/device/apps'))
      .set(device())
      .send({
        apps: [
          { appId: 'org.telegram.messenger', label: 'Telegram', category: 'messaging' },
          { appId: 'com.google.android.youtube', label: 'YouTube', category: 'video' },
        ],
      })
      .expect(200);
    const apps = await http
      .get(api(`/children/${childId}/apps`))
      .set(parent())
      .expect(200);
    expect(apps.body.map((a: { label: string }) => a.label)).toEqual(['Telegram', 'YouTube']);
  });
});
