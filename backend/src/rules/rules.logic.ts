import { Entitlements } from '../billing/entitlements';
import { PremiumRequiredException } from '../billing/premium';
import { normalizeDomain } from '../common/domain';
import { hhmmToMinutes, isValidHhmm } from '../common/time';
import { AppRule, CategoryLimit, ChildRules, Schedule, WebCategory } from '../database/entities';

export const DEFAULT_ALERT_CATEGORIES: WebCategory[] = [WebCategory.Adult, WebCategory.Gambling];
export const MAX_CUSTOM_DOMAINS = 500;

export class RuleValidationError extends Error {}

export function validateSchedules(schedules: Schedule[]): void {
  const ids = new Set<string>();
  for (const s of schedules) {
    if (ids.has(s.id)) throw new RuleValidationError(`Duplicate schedule id "${s.id}"`);
    ids.add(s.id);
    if (!s.days.length || s.days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
      throw new RuleValidationError(`Schedule "${s.name}": days must be 0 (Sun) … 6 (Sat)`);
    }
    if (!isValidHhmm(s.start) || !isValidHhmm(s.end)) {
      throw new RuleValidationError(`Schedule "${s.name}": start and end must be HH:mm`);
    }
    if (hhmmToMinutes(s.start) === hhmmToMinutes(s.end)) {
      throw new RuleValidationError(`Schedule "${s.name}": start and end can't be the same`);
    }
  }
}

export function normalizeDomains(input: string[], field: string): string[] {
  const out = new Set<string>();
  for (const raw of input) {
    const d = normalizeDomain(raw);
    if (!d) throw new RuleValidationError(`${field}: "${raw}" is not a valid website`);
    out.add(d);
  }
  if (out.size > MAX_CUSTOM_DOMAINS) throw new RuleValidationError(`${field}: at most ${MAX_CUSTOM_DOMAINS} sites`);
  return [...out];
}

/** Throws PremiumRequiredException when a change asks for more than the plan allows. */
export function assertWithinPlan(
  next: Pick<ChildRules, 'schedules' | 'appRules' | 'categoryLimits' | 'alertCategories'>,
  ent: Entitlements,
): void {
  if (next.schedules.length > ent.maxSchedules) {
    throw new PremiumRequiredException('schedules', `Your plan allows ${ent.maxSchedules} schedule(s)`);
  }
  const blocked = next.appRules.filter((r) => r.mode === 'block').length;
  if (blocked > ent.maxBlockedApps) {
    throw new PremiumRequiredException('app_blocking', `Your plan allows blocking ${ent.maxBlockedApps} apps`);
  }
  if (!ent.perAppAndCategoryLimits && (next.appRules.some((r) => r.mode === 'limit') || next.categoryLimits.length)) {
    throw new PremiumRequiredException('per_app_limits', 'Per-app and category limits need Premium');
  }
  if (!ent.extraAlertCategories && next.alertCategories.some((c) => !DEFAULT_ALERT_CATEGORIES.includes(c))) {
    throw new PremiumRequiredException('alert_categories', 'Extra alert categories need Premium');
  }
}

export interface EffectiveRules {
  version: number;
  plan: Entitlements['plan'];
  dailyLimitMinutes: number | null;
  bonusMinutesToday: number;
  schedules: Schedule[];
  appRules: AppRule[];
  categoryLimits: CategoryLimit[];
  alwaysAllowedApps: string[];
  web: {
    blockedCategories: WebCategory[];
    safeSearch: boolean;
    customBlockedDomains: string[];
    customAllowedDomains: string[];
    /** Categories whose blocked attempts the device must report right away. */
    reportCategories: WebCategory[];
    /** Whether the device should upload normal visits for browsing history. */
    reportVisits: boolean;
  };
}

/**
 * What the child device enforces. Settings above the current plan (left over after Premium
 * expires) are trimmed rather than deleted, so they come back if the family renews.
 * Adult and gambling blocking is never trimmed.
 */
export function effectiveRules(rules: ChildRules, ent: Entitlements, today: string): EffectiveRules {
  let blockedApps = 0;
  const appRules = rules.appRules.filter((r) => {
    if (r.mode === 'limit') return ent.perAppAndCategoryLimits;
    if (r.mode === 'block') return ++blockedApps <= ent.maxBlockedApps;
    return true;
  });
  const blockedCategories = [
    ...(rules.blockAdult ? [WebCategory.Adult] : []),
    ...(rules.blockGambling ? [WebCategory.Gambling] : []),
    ...rules.extraBlockedCategories.filter((c) => c !== WebCategory.Adult && c !== WebCategory.Gambling),
  ];
  return {
    version: rules.version,
    plan: ent.plan,
    dailyLimitMinutes: rules.dailyLimitMinutes,
    bonusMinutesToday: rules.bonusDate === today ? rules.bonusMinutes : 0,
    schedules: rules.schedules.slice(0, ent.maxSchedules),
    appRules,
    categoryLimits: ent.perAppAndCategoryLimits ? rules.categoryLimits : [],
    alwaysAllowedApps: rules.alwaysAllowedApps,
    web: {
      blockedCategories,
      safeSearch: rules.safeSearch,
      customBlockedDomains: rules.customBlockedDomains,
      customAllowedDomains: rules.customAllowedDomains,
      reportCategories: ent.blockedSiteAlerts
        ? rules.alertCategories.filter((c) => ent.extraAlertCategories || DEFAULT_ALERT_CATEGORIES.includes(c))
        : [],
      reportVisits: ent.browsingHistory,
    },
  };
}
