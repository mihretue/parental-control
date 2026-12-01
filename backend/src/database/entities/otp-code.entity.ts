import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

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
