import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn, Relation } from 'typeorm';
import { EventType } from './enums';
import { Child } from './child.entity';
import { Device } from './device.entity';

@Entity('device_events')
@Index(['childId', 'type', 'occurredAt'])
@Index(['deviceId', 'clientId'], { unique: true, where: '"clientId" IS NOT NULL' })
export class DeviceEvent {
  @PrimaryGeneratedColumn('uuid') id: string;

  /** Id generated on the phone, so a batch re-sent after a network error isn't stored twice. */
  @Column({ type: 'varchar', length: 64, nullable: true }) clientId: string | null;

  @ManyToOne(() => Device, { onDelete: 'CASCADE' }) device: Relation<Device>;
  @Column() deviceId: string;

  @ManyToOne(() => Child, { onDelete: 'CASCADE' }) child: Relation<Child>;
  @Column() childId: string;

  @Column({ type: 'enum', enum: EventType }) type: EventType;
  @Column({ type: 'varchar', length: 255, nullable: true }) domain: string | null;
  @Column({ type: 'varchar', length: 30, nullable: true }) category: string | null;
  @Column({ type: 'varchar', length: 255, nullable: true }) appId: string | null;
  @Column({ type: 'jsonb', default: () => "'{}'" }) meta: Record<string, unknown>;

  @Column({ type: 'timestamptz' }) occurredAt: Date;
  @CreateDateColumn() createdAt: Date;
}
