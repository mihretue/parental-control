import { Column, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { WebCategory } from './enums';

@Entity('blocklist_meta')
export class BlocklistMeta {
  @PrimaryGeneratedColumn('increment') id: number;
  @Index({ unique: true }) @Column({ type: 'enum', enum: WebCategory }) category: WebCategory;
  @Column({ default: 0 }) version: number;
  @Column({ default: 0 }) domainCount: number;
  @UpdateDateColumn() updatedAt: Date;
}
