import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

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
