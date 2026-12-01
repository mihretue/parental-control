import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
  Relation,
  UpdateDateColumn,
} from 'typeorm';
import { DevicePlatform } from './enums';
import { InstalledApp } from './rule-types';
import { Child } from './child.entity';

@Entity('devices')
export class Device {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Child, (c) => c.devices, { onDelete: 'CASCADE' }) child: Relation<Child>;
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

  /** Launchable apps on the phone, for the parent's app picker (Android). */
  @Column({ type: 'jsonb', default: () => "'[]'" }) apps: InstalledApp[];

  @Column({ type: 'timestamptz', nullable: true }) revokedAt: Date | null;

  @CreateDateColumn() pairedAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
