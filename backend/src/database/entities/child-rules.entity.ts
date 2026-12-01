import {
  Column,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  Relation,
  UpdateDateColumn,
} from 'typeorm';
import { WebCategory } from './enums';
import { AppRule, CategoryLimit, Schedule } from './rule-types';
import { Child } from './child.entity';
import { Device } from './device.entity';

@Entity('child_rules')
export class ChildRules {
  @PrimaryGeneratedColumn('uuid') id: string;

  @OneToOne(() => Child, (c) => c.rules, { onDelete: 'CASCADE' })
  @JoinColumn()
  child: Relation<Child>;
  @Index({ unique: true }) @Column() childId: string;

  /** Device-wide daily limit. Null = no limit. */
  @Column({ type: 'int', nullable: true }) dailyLimitMinutes: number | null;

  @Column({ type: 'jsonb', default: () => "'[]'" }) schedules: Schedule[];
  @Column({ type: 'jsonb', default: () => "'[]'" }) appRules: AppRule[];
  @Column({ type: 'jsonb', default: () => "'[]'" }) categoryLimits: CategoryLimit[];
  /** Apps never blocked by limits or schedules (phone, maps, education). */
  @Column({ type: 'jsonb', default: () => "'[]'" }) alwaysAllowedApps: string[];

  @Column({ default: true }) blockAdult: boolean;
  @Column({ default: true }) blockGambling: boolean;
  @Column({ type: 'jsonb', default: () => "'[]'" }) extraBlockedCategories: WebCategory[];
  @Column({ default: true }) safeSearch: boolean;
  @Column({ type: 'jsonb', default: () => "'[]'" }) customBlockedDomains: string[];
  @Column({ type: 'jsonb', default: () => "'[]'" }) customAllowedDomains: string[];

  /** Categories that trigger a parent alert when a blocked attempt happens. */
  @Column({ type: 'jsonb', default: () => `'["adult", "gambling"]'` }) alertCategories: WebCategory[];

  /** Extra minutes granted for one local date (approved requests, "+15 min"). */
  @Column({ default: 0 }) bonusMinutes: number;
  @Column({ type: 'date', nullable: true }) bonusDate: string | null;

  /** Incremented on every change so devices can tell when to re-sync. */
  @Column({ default: 1 }) version: number;

  @UpdateDateColumn() updatedAt: Date;
}
