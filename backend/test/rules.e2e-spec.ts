import { api, createTestContext, TestContext } from './support';

describe('Rules and quick actions', () => {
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

  it('starts the trial', async () => {
    await ctx.startTrial(parentToken);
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
});
