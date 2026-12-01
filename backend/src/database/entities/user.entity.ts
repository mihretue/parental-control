import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  Relation,
  UpdateDateColumn,
} from 'typeorm';
import { Language, UserRole } from './enums';
import { Alert } from './alert.entity';
import { FamilyMember } from './family-member.entity';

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

  @OneToMany(() => FamilyMember, (m) => m.user) memberships: Relation<FamilyMember[]>;

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
