import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn, Relation } from 'typeorm';
import { Child } from './child.entity';

@Entity('pairing_codes')
export class PairingCode {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Child, { onDelete: 'CASCADE' }) child: Relation<Child>;
  @Column() childId: string;

  @Index() @Column({ length: 8 }) code: string;
  @Column({ type: 'timestamptz' }) expiresAt: Date;
  @Column({ type: 'timestamptz', nullable: true }) usedAt: Date | null;

  @CreateDateColumn() createdAt: Date;
}
