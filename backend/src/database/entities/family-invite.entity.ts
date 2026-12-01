import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn, Relation } from 'typeorm';
import { Family } from './family.entity';

/** One-time code the owner shares so a second parent can join the family. */
@Entity('family_invites')
export class FamilyInvite {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Family, { onDelete: 'CASCADE' }) family: Relation<Family>;
  @Column() familyId: string;

  @Index({ unique: true }) @Column({ length: 12 }) code: string;
  @Column() createdByUserId: string;
  @Column({ type: 'timestamptz' }) expiresAt: Date;
  @Column({ type: 'uuid', nullable: true }) acceptedByUserId: string | null;
  @Column({ type: 'timestamptz', nullable: true }) acceptedAt: Date | null;

  @CreateDateColumn() createdAt: Date;
}
