import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn, Relation, Unique } from 'typeorm';
import { FamilyRole } from './enums';
import { Family } from './family.entity';
import { User } from './user.entity';

@Entity('family_members')
@Unique(['familyId', 'userId'])
export class FamilyMember {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Family, (f) => f.members, { onDelete: 'CASCADE' }) family: Relation<Family>;
  @Column() familyId: string;

  @ManyToOne(() => User, (u) => u.memberships, { onDelete: 'CASCADE' }) user: Relation<User>;
  @Column() userId: string;

  @Column({ type: 'enum', enum: FamilyRole, default: FamilyRole.Owner }) role: FamilyRole;

  @CreateDateColumn() createdAt: Date;
}
