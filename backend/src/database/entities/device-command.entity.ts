import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn, Relation } from 'typeorm';
import { CommandType } from './enums';
import { Device } from './device.entity';

@Entity('device_commands')
@Index(['deviceId', 'ackedAt'])
export class DeviceCommand {
  @PrimaryGeneratedColumn('uuid') id: string;

  @ManyToOne(() => Device, { onDelete: 'CASCADE' }) device: Relation<Device>;
  @Column() deviceId: string;

  @Column({ type: 'enum', enum: CommandType }) type: CommandType;
  @Column({ type: 'jsonb', default: () => "'{}'" }) payload: Record<string, unknown>;

  @Column({ type: 'uuid', nullable: true }) issuedByUserId: string | null;
  @Column({ type: 'timestamptz', nullable: true }) deliveredAt: Date | null;
  @Column({ type: 'timestamptz', nullable: true }) ackedAt: Date | null;

  @CreateDateColumn() createdAt: Date;
}
