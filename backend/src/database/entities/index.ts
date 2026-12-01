import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  Relation,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import {
  AlertType,
  AppCategory,
  BillingPeriod,
  PaymentStatus,
  CommandType,
  DevicePlatform,
  EventType,
  FamilyRole,
  Language,
  Plan,
  PlanSource,
  RequestStatus,
  RequestType,
  UserRole,
  WebCategory,
} from './enums';

export * from './enums';

// ---------------------------------------------------------------- users & auth

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Index({ unique: true, where: 'phone IS NOT NULL' })
  @Column({ type: 'varchar', length: 20, nullable: true })
  phone: string | null;

  @Index({ unique: true, where: 'email IS NOT NULL' })
  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true }) name: string | null;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.Parent }) role: UserRole;

  @Column({ type: 'enum', enum: Language, default: Language.Amharic }) language: Language;

  /** Alert quiet hours in the family's timezone, "HH:mm". Blocking still works; only pushes are held. */
  @Column({ type: 'varchar', length: 5, nullable: true }) quietStart: string | null;
  @Column({ type: 'varchar', length: 5, nullable: true }) quietEnd: string | null;

  @OneToMany(() => FamilyMember, (m) => m.user) memberships: FamilyMember[];

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity('otp_codes')
export class OtpCode {
  @PrimaryGeneratedColumn('uuid') id: string;

  /** Normalised phone number or lower-cased email. */
  @Index() @Column({ length: 255 }) target: string;

  @Column({ length: 100 }) codeHash: string;
  @Column({ type: 'timestamptz' }) expiresAt: Date;
  @Column({ default: 0 }) attempts: number;
  @Column({ type: 'timestamptz', nullable: true }) consumedAt: Date | null;

  @CreateDateColumn() createdAt: Date;
}

@Entity('parent_push_tokens')
export class ParentPushToken {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;
  @Column() userId: string;

  @Index({ unique: true }) @Column({ length: 512 }) token: string;
  @Column({ type: 'varchar', length: 10 }) platform: string;

  @CreateDateColumn() createdAt: Date;
}

// ---------------------------------------------------------------- families

@Entity('families')
export class Family {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column({ length: 100, default: 'My family' }) name: string;
  @Column({ length: 64 }) timezone: string;

  @Column({ type: 'enum', enum: Plan, default: Plan.Free }) plan: Plan;
  @Column({ type: 'timestamptz', nullable: true }) planExpiresAt: Date | null;
  @Column({ type: 'enum', enum: PlanSource, nullable: true }) planSource: PlanSource | null;
  /** The free trial can be used once per family. */
  @Column({ default: false }) trialUsed: boolean;

  @OneToMany(() => FamilyMember, (m) => m.family) members: FamilyMember[];
  @OneToMany(() => Child, (c) => c.family) children: Child[];

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity('family_members')
@Unique(['familyId', 'userId'])
export class FamilyMember {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Family, (f) => f.members, { onDelete: 'CASCADE' }) family: Family;
  @Column() familyId: string;

  @ManyToOne(() => User, (u) => u.memberships, { onDelete: 'CASCADE' }) user: User;
  @Column() userId: string;

  @Column({ type: 'enum', enum: FamilyRole, default: FamilyRole.Owner }) role: FamilyRole;

  @CreateDateColumn() createdAt: Date;
}

// ---------------------------------------------------------------- children & devices

@Entity('children')
export class Child {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Family, (f) => f.children, { onDelete: 'CASCADE' }) family: Family;
  @Index() @Column() familyId: string;

  @Column({ length: 100 }) name: string;
  @Column({ type: 'smallint', nullable: true }) birthYear: number | null;
  @Column({ type: 'varchar', length: 500, nullable: true }) avatarUrl: string | null;

  @OneToMany(() => Device, (d) => d.child) devices: Device[];
  @OneToOne(() => ChildRules, (r) => r.child) rules: Relation<ChildRules>;

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity('devices')
export class Device {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Child, (c) => c.devices, { onDelete: 'CASCADE' }) child: Child;
  @Index() @Column() childId: string;

  @Column({ type: 'enum', enum: DevicePlatform }) platform: DevicePlatform;
  @Column({ type: 'varchar', length: 100, nullable: true }) model: string | null;
  @Column({ type: 'varchar', length: 30, nullable: true }) appVersion: string | null;
  @Column({ type: 'varchar', length: 512, nullable: true }) pushToken: string | null;

  @Column({ type: 'timestamptz', nullable: true }) lastSeenAt: Date | null;
  @Column({ type: 'smallint', nullable: true }) batteryLevel: number | null;
  @Column({ default: false }) isLocked: boolean;
  /** Whether the web filter (VPN / content filter) is currently running. */
  @Column({ default: true }) filterActive: boolean;

  @Column({ type: 'timestamptz', nullable: true }) revokedAt: Date | null;

  @CreateDateColumn() pairedAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity('pairing_codes')
export class PairingCode {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Child, { onDelete: 'CASCADE' }) child: Child;
  @Column() childId: string;

  @Index() @Column({ length: 8 }) code: string;
  @Column({ type: 'timestamptz' }) expiresAt: Date;
  @Column({ type: 'timestamptz', nullable: true }) usedAt: Date | null;

  @CreateDateColumn() createdAt: Date;
}

// ---------------------------------------------------------------- rules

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

@Entity('child_rules')
export class ChildRules {
  @PrimaryGeneratedColumn('uuid') id: string;

  @OneToOne(() => Child, (c) => c.rules, { onDelete: 'CASCADE' })
  @JoinColumn()
  child: Child;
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
  @Column({ type: 'jsonb', default: () => `'["adult","gambling"]'` }) alertCategories: WebCategory[];

  /** Extra minutes granted for one local date (approved requests, "+15 min"). */
  @Column({ default: 0 }) bonusMinutes: number;
  @Column({ type: 'date', nullable: true }) bonusDate: string | null;

  /** Incremented on every change so devices can tell when to re-sync. */
  @Column({ default: 1 }) version: number;

  @UpdateDateColumn() updatedAt: Date;
}

// ---------------------------------------------------------------- commands, events, alerts

@Entity('device_commands')
@Index(['deviceId', 'ackedAt'])
export class DeviceCommand {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Device, { onDelete: 'CASCADE' }) device: Device;
  @Column() deviceId: string;

  @Column({ type: 'enum', enum: CommandType }) type: CommandType;
  @Column({ type: 'jsonb', default: () => "'{}'" }) payload: Record<string, unknown>;

  @Column({ type: 'uuid', nullable: true }) issuedByUserId: string | null;
  @Column({ type: 'timestamptz', nullable: true }) deliveredAt: Date | null;
  @Column({ type: 'timestamptz', nullable: true }) ackedAt: Date | null;

  @CreateDateColumn() createdAt: Date;
}

@Entity('device_events')
@Index(['childId', 'type', 'occurredAt'])
@Index(['deviceId', 'clientId'], { unique: true, where: '"clientId" IS NOT NULL' })
export class DeviceEvent {
  @PrimaryGeneratedColumn('uuid') id: string;

  /** Id generated on the phone, so a batch re-sent after a network error isn't stored twice. */
  @Column({ type: 'varchar', length: 64, nullable: true }) clientId: string | null;

  @ManyToOne(() => Device, { onDelete: 'CASCADE' }) device: Device;
  @Column() deviceId: string;

  @ManyToOne(() => Child, { onDelete: 'CASCADE' }) child: Child;
  @Column() childId: string;

  @Column({ type: 'enum', enum: EventType }) type: EventType;
  @Column({ type: 'varchar', length: 255, nullable: true }) domain: string | null;
  @Column({ type: 'varchar', length: 30, nullable: true }) category: string | null;
  @Column({ type: 'varchar', length: 255, nullable: true }) appId: string | null;
  @Column({ type: 'jsonb', default: () => "'{}'" }) meta: Record<string, unknown>;

  @Column({ type: 'timestamptz' }) occurredAt: Date;
  @CreateDateColumn() createdAt: Date;
}

@Entity('alerts')
@Index(['familyId', 'createdAt'])
@Index(['childId', 'type', 'category', 'lastAt'])
export class Alert {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Family, { onDelete: 'CASCADE' }) family: Family;
  @Column() familyId: string;

  @ManyToOne(() => Child, { onDelete: 'CASCADE' }) child: Child;
  @Column() childId: string;

  @Column({ type: 'enum', enum: AlertType }) type: AlertType;
  @Column({ type: 'varchar', length: 30, nullable: true }) category: string | null;

  @Column({ length: 200 }) title: string;
  @Column({ length: 500 }) body: string;

  /** Number of grouped occurrences (repeated attempts within the grouping window). */
  @Column({ default: 1 }) count: number;
  @Column({ type: 'timestamptz' }) firstAt: Date;
  @Column({ type: 'timestamptz' }) lastAt: Date;

  @Column({ type: 'jsonb', default: () => "'{}'" }) data: Record<string, unknown>;
  @Column({ type: 'timestamptz', nullable: true }) readAt: Date | null;

  @CreateDateColumn() createdAt: Date;
}

@Entity('child_requests')
@Index(['childId', 'status'])
export class ChildRequest {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Child, { onDelete: 'CASCADE' }) child: Child;
  @Column() childId: string;

  @ManyToOne(() => Device, { onDelete: 'SET NULL', nullable: true }) device: Device | null;
  @Column({ type: 'uuid', nullable: true }) deviceId: string | null;

  @Column({ type: 'enum', enum: RequestType }) type: RequestType;
  @Column({ type: 'int', nullable: true }) minutes: number | null;
  /** App id or domain for unblock requests. */
  @Column({ type: 'varchar', length: 255, nullable: true }) target: string | null;
  @Column({ type: 'varchar', length: 300, nullable: true }) note: string | null;

  @Column({ type: 'enum', enum: RequestStatus, default: RequestStatus.Pending }) status: RequestStatus;
  @Column({ type: 'uuid', nullable: true }) decidedByUserId: string | null;
  @Column({ type: 'timestamptz', nullable: true }) decidedAt: Date | null;

  @CreateDateColumn() createdAt: Date;
}

// ---------------------------------------------------------------- usage

@Entity('usage_records')
@Unique(['deviceId', 'date', 'appId'])
@Index(['childId', 'date'])
export class UsageRecord {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Child, { onDelete: 'CASCADE' }) child: Child;
  @Column() childId: string;

  @ManyToOne(() => Device, { onDelete: 'CASCADE' }) device: Device;
  @Column() deviceId: string;

  /** Local date in the family's timezone, YYYY-MM-DD. */
  @Column({ type: 'date' }) date: string;
  @Column({ length: 255 }) appId: string;
  @Column({ type: 'varchar', length: 100, nullable: true }) label: string | null;
  @Column({ type: 'enum', enum: AppCategory, default: AppCategory.Other }) category: AppCategory;
  @Column({ default: 0 }) minutes: number;

  @UpdateDateColumn() updatedAt: Date;
}

// ---------------------------------------------------------------- blocklists & billing

@Entity('blocklist_domains')
@Unique(['category', 'domain'])
export class BlocklistDomain {
  @PrimaryGeneratedColumn('increment') id: number;

  @Index() @Column({ type: 'enum', enum: WebCategory }) category: WebCategory;
  @Column({ length: 253 }) domain: string;
  /** Where the entry came from, e.g. "hagezi-gambling", "local". */
  @Column({ length: 50, default: 'local' }) source: string;

  @CreateDateColumn() createdAt: Date;
}

@Entity('blocklist_meta')
export class BlocklistMeta {
  @PrimaryGeneratedColumn('increment') id: number;
  @Index({ unique: true }) @Column({ type: 'enum', enum: WebCategory }) category: WebCategory;
  @Column({ default: 0 }) version: number;
  @Column({ default: 0 }) domainCount: number;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity('activation_codes')
export class ActivationCode {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Index({ unique: true }) @Column({ length: 20 }) code: string;
  @Column() days: number;
  /** Free-text note: which agent or school batch this code belongs to. */
  @Column({ type: 'varchar', length: 100, nullable: true }) batch: string | null;

  @Column({ type: 'uuid', nullable: true }) redeemedByFamilyId: string | null;
  @Column({ type: 'timestamptz', nullable: true }) redeemedAt: Date | null;

  @CreateDateColumn() createdAt: Date;
}

@Entity('billing_events')
export class BillingEvent {
  @PrimaryGeneratedColumn('uuid') id: string;
  /** Provider event id, used to ignore duplicate webhook deliveries. */
  @Index({ unique: true }) @Column({ length: 100 }) externalId: string;
  @Column({ length: 30 }) provider: string;
  @Column({ type: 'varchar', length: 50 }) type: string;
  @Column({ type: 'uuid', nullable: true }) familyId: string | null;
  @Column({ type: 'jsonb' }) payload: Record<string, unknown>;
  @CreateDateColumn() createdAt: Date;
}

/** A web payment through Chapa (telebirr, CBE Birr, cards, …). */
@Entity('payments')
export class Payment {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Family, { onDelete: 'CASCADE' }) family: Family;
  @Index() @Column() familyId: string;

  @Index({ unique: true }) @Column({ length: 60 }) txRef: string;
  @Column({ type: 'enum', enum: BillingPeriod }) period: BillingPeriod;
  @Column() days: number;
  @Column({ type: 'numeric', precision: 10, scale: 2 }) amount: string;
  @Column({ length: 3, default: 'ETB' }) currency: string;
  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.Pending }) status: PaymentStatus;
  @Column({ type: 'varchar', length: 500, nullable: true }) checkoutUrl: string | null;
  @Column({ type: 'varchar', length: 30, nullable: true }) method: string | null;
  @Column({ type: 'timestamptz', nullable: true }) paidAt: Date | null;

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

/** One-time code the owner shares so a second parent can join the family. */
@Entity('family_invites')
export class FamilyInvite {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Family, { onDelete: 'CASCADE' }) family: Family;
  @Column() familyId: string;

  @Index({ unique: true }) @Column({ length: 12 }) code: string;
  @Column() createdByUserId: string;
  @Column({ type: 'timestamptz' }) expiresAt: Date;
  @Column({ type: 'uuid', nullable: true }) acceptedByUserId: string | null;
  @Column({ type: 'timestamptz', nullable: true }) acceptedAt: Date | null;

  @CreateDateColumn() createdAt: Date;
}

export const ENTITIES = [
  Payment,
  FamilyInvite,
  User,
  OtpCode,
  ParentPushToken,
  Family,
  FamilyMember,
  Child,
  Device,
  PairingCode,
  ChildRules,
  DeviceCommand,
  DeviceEvent,
  Alert,
  ChildRequest,
  UsageRecord,
  BlocklistDomain,
  BlocklistMeta,
  ActivationCode,
  BillingEvent,
];
