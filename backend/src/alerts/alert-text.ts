import { TamperKind, WebCategory } from '../database/entities';

export const CATEGORY_LABEL: Record<string, string> = {
  [WebCategory.Adult]: 'an adult site',
  [WebCategory.Gambling]: 'a gambling site',
  [WebCategory.Drugs]: 'a drugs site',
  [WebCategory.Violence]: 'a violent site',
  custom: 'a site you blocked',
};

export const TAMPER_LABEL: Record<string, string> = {
  [TamperKind.VpnOff]: 'turned off web protection',
  [TamperKind.AppDisabled]: 'disabled the app',
  [TamperKind.UninstallAttempt]: 'tried to uninstall the app',
  [TamperKind.PermissionRevoked]: 'removed a permission the app needs',
};

export const time = (d: Date, tz: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(d);
