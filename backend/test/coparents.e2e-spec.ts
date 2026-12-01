import { api, createTestContext, TestContext } from './support';

describe('Co-parents', () => {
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
});
