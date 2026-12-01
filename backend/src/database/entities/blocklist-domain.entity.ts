import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { WebCategory } from './enums';

@Entity('blocklist_domains')
@Unique(['category', 'domain'])
export class BlocklistDomain {
  @PrimaryGeneratedColumn('increment') id: number;

  @Index() @Column({ type: 'enum', enum: WebCategory }) category: WebCategory;
  @Column({ length: 253 }) domain: string;
  /** Where the entry came from, e.g. "hagezi-gambling", "local". */
  @Column({ length: 50, default: 'local' }) source: string;

  @CreateDateColumn() createdAt: Date;
}
