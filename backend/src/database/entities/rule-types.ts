import { AppCategory } from './enums';

export interface Schedule {
  id: string;
  name: string;
  /** 0 = Sunday … 6 = Saturday */
  days: number[];
  /** "HH:mm" local time; may cross midnight (e.g. 21:00 → 06:00). */
  start: string;
  end: string;
  /** Apps still usable during this schedule (on top of alwaysAllowed). */
  allowedApps?: string[];
}

export interface AppRule {
  /** Android package name or iOS application token. */
  appId: string;
  label?: string;
  mode: 'block' | 'allow' | 'limit';
  dailyLimitMinutes?: number;
}

export interface CategoryLimit {
  category: AppCategory;
  dailyLimitMinutes: number;
}

export interface InstalledApp {
  appId: string;
  label: string;
  category: AppCategory;
}
