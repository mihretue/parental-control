import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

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
