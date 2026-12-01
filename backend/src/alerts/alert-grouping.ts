export type PushDecision = 'first' | 'grouped' | null;

export interface GroupingDecision {
  /** Start a new alert, or add one more attempt to the open one. */
  action: 'create' | 'increment';
  /** Which push to send, if any. */
  push: PushDecision;
  count: number;
}

/**
 * Repeated blocked attempts inside the window become one alert. The parent gets a push for the
 * first attempt and one more when the count reaches the threshold ("5 attempts in 10 minutes"),
 * never one push per attempt.
 */
export function decideGrouping(
  open: { count: number; lastAt: Date } | null,
  now: Date,
  windowMinutes: number,
  threshold: number,
): GroupingDecision {
  if (!open || now.getTime() - open.lastAt.getTime() > windowMinutes * 60_000) {
    return { action: 'create', push: 'first', count: 1 };
  }
  const count = open.count + 1;
  return { action: 'increment', push: count === threshold ? 'grouped' : null, count };
}
