import { Family, Plan } from '../database/entities';

export interface Entitlements {
  plan: Plan;
  maxChildren: number;
  maxDevicesPerChild: number;
  maxSchedules: number;
  maxBlockedApps: number;
  perAppAndCategoryLimits: boolean;
  blockedSiteAlerts: boolean;
  tamperAlerts: boolean;
  browsingHistory: boolean;
  /** How many days of usage reports are visible (1 = today only). */
  reportDays: number;
  coParents: boolean;
  extraAlertCategories: boolean;
}

/**
 * Free keeps every safety feature (lock, limits, adult/gambling blocking, requests).
 * Premium adds alerts, history, more children and finer controls.
 */
export const PLAN_ENTITLEMENTS: Record<Plan, Entitlements> = {
  [Plan.Free]: {
    plan: Plan.Free,
    maxChildren: 1,
    maxDevicesPerChild: 1,
    maxSchedules: 1,
    maxBlockedApps: 3,
    perAppAndCategoryLimits: false,
    blockedSiteAlerts: false,
    tamperAlerts: false,
    browsingHistory: false,
    reportDays: 1,
    coParents: false,
    extraAlertCategories: false,
  },
  [Plan.Premium]: {
    plan: Plan.Premium,
    maxChildren: 5,
    maxDevicesPerChild: 3,
    maxSchedules: 20,
    maxBlockedApps: 500,
    perAppAndCategoryLimits: true,
    blockedSiteAlerts: true,
    tamperAlerts: true,
    browsingHistory: true,
    reportDays: 90,
    coParents: true,
    extraAlertCategories: true,
  },
};

/** The plan actually in force right now: an expired Premium falls back to Free. */
export function effectivePlan(family: Pick<Family, 'plan' | 'planExpiresAt'>, now = new Date()): Plan {
  if (family.plan === Plan.Premium && (!family.planExpiresAt || family.planExpiresAt > now)) {
    return Plan.Premium;
  }
  return Plan.Free;
}

export function entitlementsFor(family: Pick<Family, 'plan' | 'planExpiresAt'>, now = new Date()): Entitlements {
  return PLAN_ENTITLEMENTS[effectivePlan(family, now)];
}
