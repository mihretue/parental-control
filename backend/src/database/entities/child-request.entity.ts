import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn, Relation } from 'typeorm';
import { RequestStatus, RequestType } from './enums';
import { Child } from './child.entity';
import { Device } from './device.entity';

@Entity('child_requests')
@Index(['childId', 'status'])
export class ChildRequest {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Child, { onDelete: 'CASCADE' }) child: Relation<Child>;
  @Column() childId: string;

  @ManyToOne(() => Device, { onDelete: 'SET NULL', nullable: true }) device: Relation<Device> | null;
  @Column({ type: 'uuid', nullable: true }) deviceId: string | null;

  @Column({ type: 'enum', enum: RequestType }) type: RequestType;
  @Column({ type: 'int', nullable: true }) minutes: number | null;
  /** App id or domain for unblock requests. */
  @Column({ type: 'varchar', length: 255, nullable: true }) target: string | null;
  @Column({ type: 'varchar', length: 300, nullable: true }) note: string | null;

  @Column({ type: 'enum', enum: RequestStatus, default: RequestStatus.Pending }) status: RequestStatus;
  @Column({ type: 'uuid', nullable: true }) decidedByUserId: string | null;
  @Column({ type: 'timestamptz', nullable: true }) decidedAt: Date | null;

  @CreateDateColumn() createdAt: Date;
}
