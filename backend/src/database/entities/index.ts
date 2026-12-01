export * from './enums';
export * from './rule-types';
export * from './user.entity';
export * from './otp-code.entity';
export * from './parent-push-token.entity';
export * from './family.entity';
export * from './family-member.entity';
export * from './child.entity';
export * from './device.entity';
export * from './pairing-code.entity';
export * from './child-rules.entity';
export * from './device-command.entity';
export * from './device-event.entity';
export * from './alert.entity';
export * from './child-request.entity';
export * from './usage-record.entity';
export * from './blocklist-domain.entity';
export * from './blocklist-meta.entity';
export * from './activation-code.entity';
export * from './billing-event.entity';
export * from './payment.entity';
export * from './family-invite.entity';

import { Payment } from './payment.entity';
import { FamilyInvite } from './family-invite.entity';
import { User } from './user.entity';
import { OtpCode } from './otp-code.entity';
import { ParentPushToken } from './parent-push-token.entity';
import { Family } from './family.entity';
import { FamilyMember } from './family-member.entity';
import { Child } from './child.entity';
import { Device } from './device.entity';
import { PairingCode } from './pairing-code.entity';
import { ChildRules } from './child-rules.entity';
import { DeviceCommand } from './device-command.entity';
import { DeviceEvent } from './device-event.entity';
import { Alert } from './alert.entity';
import { ChildRequest } from './child-request.entity';
import { UsageRecord } from './usage-record.entity';
import { BlocklistDomain } from './blocklist-domain.entity';
import { BlocklistMeta } from './blocklist-meta.entity';
import { ActivationCode } from './activation-code.entity';
import { BillingEvent } from './billing-event.entity';

export const ENTITIES = [
  Payment,
  FamilyInvite,
  User,
  OtpCode,
  ParentPushToken,
  Family,
  FamilyMember,
  Child,
  Device,
  PairingCode,
  ChildRules,
  DeviceCommand,
  DeviceEvent,
  Alert,
  ChildRequest,
  UsageRecord,
  BlocklistDomain,
  BlocklistMeta,
  ActivationCode,
  BillingEvent,
];
