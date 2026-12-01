export enum UserRole {
  Parent = 'parent',
  Admin = 'admin',
}

export enum Language {
  Amharic = 'am',
  English = 'en',
}

export enum Plan {
  Free = 'free',
  Premium = 'premium',
}

export enum PlanSource {
  Store = 'store',
  Web = 'web',
  Code = 'code',
  Trial = 'trial',
}

export enum FamilyRole {
  Owner = 'owner',
  CoParent = 'coparent',
}

export enum DevicePlatform {
  Android = 'android',
  Ios = 'ios',
}

export enum CommandType {
  Lock = 'lock',
  Unlock = 'unlock',
  AddTime = 'add_time',
  SyncRules = 'sync_rules',
  SyncBlocklists = 'sync_blocklists',
}

export enum EventType {
  /** A site in a blocked category or custom block list was blocked. */
  SiteBlocked = 'site_blocked',
  /** A normal site visit (Android only; feeds browsing history). */
  SiteVisit = 'site_visit',
  /** An app was blocked by a rule or schedule. */
  AppBlocked = 'app_blocked',
  /** Protection was weakened: VPN off, app disabled, uninstall attempt. */
  Tamper = 'tamper',
  /** A daily, category or app limit was reached. */
  LimitReached = 'limit_reached',
}

export enum TamperKind {
  VpnOff = 'vpn_off',
  AppDisabled = 'app_disabled',
  UninstallAttempt = 'uninstall_attempt',
  PermissionRevoked = 'permission_revoked',
}

export enum AlertType {
  BlockedSite = 'blocked_site',
  Tamper = 'tamper',
  LimitReached = 'limit_reached',
  Request = 'request',
}

export enum RequestType {
  MoreTime = 'more_time',
  UnblockApp = 'unblock_app',
  UnblockSite = 'unblock_site',
}

export enum RequestStatus {
  Pending = 'pending',
  Approved = 'approved',
  Denied = 'denied',
}

/** Web categories the filter knows about. Adult and gambling are the alerting defaults. */
export enum WebCategory {
  Adult = 'adult',
  Gambling = 'gambling',
  Drugs = 'drugs',
  Violence = 'violence',
}

/** App categories for category time limits. */
export enum AppCategory {
  Games = 'games',
  Social = 'social',
  Video = 'video',
  Messaging = 'messaging',
  Education = 'education',
  Other = 'other',
}

export enum PaymentStatus {
  Pending = 'pending',
  Paid = 'paid',
  Failed = 'failed',
}

export enum BillingPeriod {
  Monthly = 'monthly',
  Yearly = 'yearly',
}
