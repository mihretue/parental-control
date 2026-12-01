import { decideGrouping } from '../alerts/alert-grouping';
import { effectivePlan, PLAN_ENTITLEMENTS } from '../billing/entitlements';
import { PremiumRequiredException } from '../billing/premium';
import { ChildRules, Plan, WebCategory } from '../database/entities';
import {
  assertWithinPlan,
  effectiveRules,
  normalizeDomains,
  RuleValidationError,
  validateSchedules,
} from './rules.logic';

const free = PLAN_ENTITLEMENTS[Plan.Free];
const premium = PLAN_ENTITLEMENTS[Plan.Premium];

function rules(overrides: Partial<ChildRules> = {}): ChildRules {
  return {
    id: 'r1',
    childId: 'c1',
    dailyLimitMinutes: 180,
    schedules: [],
    appRules: [],
    categoryLimits: [],
    alwaysAllowedApps: [],
    blockAdult: true,
    blockGambling: true,
    extraBlockedCategories: [],
    safeSearch: true,
    customBlockedDomains: [],
    customAllowedDomains: [],
    alertCategories: [WebCategory.Adult, WebCategory.Gambling],
    bonusMinutes: 0,
    bonusDate: null,
    version: 3,
    ...overrides,
  } as ChildRules;
}

const bedtime = { id: 's1', name: 'Bedtime', days: [0, 1, 2, 3, 4, 5, 6], start: '21:00', end: '06:00' };
const school = { id: 's2', name: 'School', days: [1, 2, 3, 4, 5], start: '08:00', end: '15:00' };

describe('validateSchedules', () => {
  it('accepts schedules that cross midnight', () => expect(() => validateSchedules([bedtime])).not.toThrow());
  it('rejects bad days, times and duplicates', () => {
    expect(() => validateSchedules([{ ...bedtime, days: [7] }])).toThrow(RuleValidationError);
    expect(() => validateSchedules([{ ...bedtime, start: '25:00' }])).toThrow(RuleValidationError);
    expect(() => validateSchedules([{ ...bedtime, end: '21:00' }])).toThrow(RuleValidationError);
    expect(() => validateSchedules([bedtime, bedtime])).toThrow(RuleValidationError);
  });
});

describe('normalizeDomains', () => {
  it('normalises and de-duplicates', () =>
    expect(normalizeDomains(['https://www.bet.et/x', 'BET.ET'], 'Blocked')).toEqual(['bet.et']));
  it('rejects invalid sites', () => expect(() => normalizeDomains(['nope'], 'Blocked')).toThrow(RuleValidationError));
});

describe('assertWithinPlan', () => {
  it('lets Free use one schedule and three blocked apps', () => {
    const next = rules({
      schedules: [bedtime],
      appRules: ['a', 'b', 'c'].map((appId) => ({ appId, mode: 'block' as const })),
    });
    expect(() => assertWithinPlan(next, free)).not.toThrow();
  });

  it('needs Premium for a second schedule, a fourth blocked app, per-app limits and extra alert categories', () => {
    expect(() => assertWithinPlan(rules({ schedules: [bedtime, school] }), free)).toThrow(PremiumRequiredException);
    expect(() =>
      assertWithinPlan(
        rules({ appRules: ['a', 'b', 'c', 'd'].map((appId) => ({ appId, mode: 'block' as const })) }),
        free,
      ),
    ).toThrow(PremiumRequiredException);
    expect(() =>
      assertWithinPlan(rules({ appRules: [{ appId: 'tg', mode: 'limit', dailyLimitMinutes: 30 }] }), free),
    ).toThrow(PremiumRequiredException);
    expect(() => assertWithinPlan(rules({ alertCategories: [WebCategory.Drugs] }), free)).toThrow(
      PremiumRequiredException,
    );
    expect(() => assertWithinPlan(rules({ schedules: [bedtime, school] }), premium)).not.toThrow();
  });
});

describe('effectiveRules', () => {
  it('trims Premium settings after a downgrade but keeps adult and gambling blocking', () => {
    const r = rules({
      schedules: [bedtime, school],
      appRules: [
        { appId: 'tg', mode: 'limit', dailyLimitMinutes: 30 },
        ...['a', 'b', 'c', 'd'].map((appId) => ({ appId, mode: 'block' as const })),
      ],
      categoryLimits: [{ category: 'games' as never, dailyLimitMinutes: 60 }],
    });
    const eff = effectiveRules(r, free, '2026-12-01');
    expect(eff.schedules).toEqual([bedtime]);
    expect(eff.appRules.map((a) => a.appId)).toEqual(['a', 'b', 'c']);
    expect(eff.categoryLimits).toEqual([]);
    expect(eff.web.blockedCategories).toEqual([WebCategory.Adult, WebCategory.Gambling]);
    expect(eff.web.reportCategories).toEqual([]);
    expect(eff.web.reportVisits).toBe(false);
  });

  it('reports alert categories and visits on Premium', () => {
    const eff = effectiveRules(rules(), premium, '2026-12-01');
    expect(eff.web.reportCategories).toEqual([WebCategory.Adult, WebCategory.Gambling]);
    expect(eff.web.reportVisits).toBe(true);
  });

  it('counts bonus minutes only on the day they were given', () => {
    const r = rules({ bonusMinutes: 30, bonusDate: '2026-12-01' });
    expect(effectiveRules(r, free, '2026-12-01').bonusMinutesToday).toBe(30);
    expect(effectiveRules(r, free, '2026-12-02').bonusMinutesToday).toBe(0);
  });
});

describe('effectivePlan', () => {
  const now = new Date('2026-12-01T12:00:00Z');
  it('falls back to Free when Premium has expired', () => {
    expect(effectivePlan({ plan: Plan.Premium, planExpiresAt: new Date('2026-11-30T00:00:00Z') }, now)).toBe(Plan.Free);
    expect(effectivePlan({ plan: Plan.Premium, planExpiresAt: new Date('2026-12-08T00:00:00Z') }, now)).toBe(
      Plan.Premium,
    );
    expect(effectivePlan({ plan: Plan.Free, planExpiresAt: null }, now)).toBe(Plan.Free);
  });
});

describe('decideGrouping', () => {
  const t0 = new Date('2026-12-01T10:00:00Z');
  const at = (min: number) => new Date(t0.getTime() + min * 60_000);

  it('pushes the first attempt, groups repeats, and pushes again at the threshold', () => {
    expect(decideGrouping(null, t0, 10, 5)).toEqual({ action: 'create', push: 'first', count: 1 });
    expect(decideGrouping({ count: 1, lastAt: t0 }, at(1), 10, 5)).toEqual({
      action: 'increment',
      push: null,
      count: 2,
    });
    expect(decideGrouping({ count: 4, lastAt: at(3) }, at(4), 10, 5)).toEqual({
      action: 'increment',
      push: 'grouped',
      count: 5,
    });
    expect(decideGrouping({ count: 5, lastAt: at(4) }, at(5), 10, 5)).toEqual({
      action: 'increment',
      push: null,
      count: 6,
    });
  });

  it('starts a new alert once the window has passed', () => {
    expect(decideGrouping({ count: 3, lastAt: t0 }, at(11), 10, 5).action).toBe('create');
  });
});
