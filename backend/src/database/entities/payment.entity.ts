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
import { BillingPeriod, PaymentStatus } from './enums';
import { Family } from './family.entity';

/** A web payment through Chapa (telebirr, CBE Birr, cards, …). */
@Entity('payments')
export class Payment {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Family, { onDelete: 'CASCADE' }) family: Relation<Family>;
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
