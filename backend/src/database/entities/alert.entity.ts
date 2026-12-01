import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn, Relation } from 'typeorm';
import { AlertType } from './enums';
import { Child } from './child.entity';
import { Family } from './family.entity';

@Entity('alerts')
@Index(['familyId', 'createdAt'])
@Index(['childId', 'type', 'category', 'lastAt'])
export class Alert {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Family, { onDelete: 'CASCADE' }) family: Relation<Family>;
  @Column() familyId: string;

  @ManyToOne(() => Child, { onDelete: 'CASCADE' }) child: Relation<Child>;
  @Column() childId: string;

  @Column({ type: 'enum', enum: AlertType }) type: AlertType;
  @Column({ type: 'varchar', length: 30, nullable: true }) category: string | null;

  @Column({ length: 200 }) title: string;
  @Column({ length: 500 }) body: string;

  /** Number of grouped occurrences (repeated attempts within the grouping window). */
  @Column({ default: 1 }) count: number;
  @Column({ type: 'timestamptz' }) firstAt: Date;
  @Column({ type: 'timestamptz' }) lastAt: Date;

  @Column({ type: 'jsonb', default: () => "'{}'" }) data: Record<string, unknown>;
  @Column({ type: 'timestamptz', nullable: true }) readAt: Date | null;

  @CreateDateColumn() createdAt: Date;
}
