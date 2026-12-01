import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  Relation,
  UpdateDateColumn,
} from 'typeorm';
import { Plan, PlanSource } from './enums';
import { Child } from './child.entity';
import { FamilyMember } from './family-member.entity';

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

  @OneToMany(() => FamilyMember, (m) => m.family) members: Relation<FamilyMember[]>;
  @OneToMany(() => Child, (c) => c.family) children: Relation<Child[]>;

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
