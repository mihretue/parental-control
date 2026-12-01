import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  Relation,
  UpdateDateColumn,
} from 'typeorm';
import { ChildRules } from './child-rules.entity';
import { Device } from './device.entity';
import { Family } from './family.entity';

@Entity('children')
export class Child {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Family, (f) => f.children, { onDelete: 'CASCADE' }) family: Relation<Family>;
  @Index() @Column() familyId: string;

  @Column({ length: 100 }) name: string;
  @Column({ type: 'smallint', nullable: true }) birthYear: number | null;
  @Column({ type: 'varchar', length: 500, nullable: true }) avatarUrl: string | null;

  @OneToMany(() => Device, (d) => d.child) devices: Relation<Device[]>;
  @OneToOne(() => ChildRules, (r) => r.child) rules: Relation<ChildRules>;

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
