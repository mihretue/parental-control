import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn, Relation } from 'typeorm';
import { User } from './user.entity';

@Entity('parent_push_tokens')
export class ParentPushToken {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: Relation<User>;
  @Column() userId: string;

  @Index({ unique: true }) @Column({ length: 512 }) token: string;
  @Column({ type: 'varchar', length: 10 }) platform: string;

  @CreateDateColumn() createdAt: Date;
}
