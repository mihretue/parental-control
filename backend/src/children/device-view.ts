import { Device } from '../database/entities';

/** A device that hasn't checked in for this long shows as offline. */
const ONLINE_WINDOW_MS = 5 * 60_000;

/** How a paired phone is shown to the parent. */
export function deviceView(d: Device) {
  return {
    id: d.id,
    platform: d.platform,
    model: d.model,
    appVersion: d.appVersion,
    online: !!d.lastSeenAt && Date.now() - d.lastSeenAt.getTime() < ONLINE_WINDOW_MS,
    lastSeenAt: d.lastSeenAt,
    batteryLevel: d.batteryLevel,
    isLocked: d.isLocked,
    filterActive: d.filterActive,
    pairedAt: d.pairedAt,
  };
}
