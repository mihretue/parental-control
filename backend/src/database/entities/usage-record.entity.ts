import { Column, Entity, Index, ManyToOne, PrimaryGeneratedColumn, Relation, Unique, UpdateDateColumn } from 'typeorm';
import { AppCategory } from './enums';
import { Child } from './child.entity';
import { Device } from './device.entity';

@Entity('usage_records')
@Unique(['deviceId', 'date', 'appId'])
@Index(['childId', 'date'])
export class UsageRecord {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Child, { onDelete: 'CASCADE' }) child: Relation<Child>;
  @Column() childId: string;

  @ManyToOne(() => Device, { onDelete: 'CASCADE' }) device: Relation<Device>;
  @Column() deviceId: string;

  /** Local date in the family's timezone, YYYY-MM-DD. */
  @Column({ type: 'date' }) date: string;
  @Column({ length: 255 }) appId: string;
  @Column({ type: 'varchar', length: 100, nullable: true }) label: string | null;
  @Column({ type: 'enum', enum: AppCategory, default: AppCategory.Other }) category: AppCategory;
  @Column({ default: 0 }) minutes: number;

  @UpdateDateColumn() updatedAt: Date;
}
