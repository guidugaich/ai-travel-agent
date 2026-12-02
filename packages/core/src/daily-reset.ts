import type { UserId } from "./domain.ts";
import { locate } from "./location.ts";
import type { Deps } from "./ports.ts";
import { cityName, formatClock, formatDuration } from "./time/format.ts";
import { userZone } from "./whereabouts.ts";

/** A daily allowance runs per UTC day, so travelling across timezones can't stretch or shrink it. */
export interface DailyReset {
  /** Today's UTC date, such as "2026-10-13". */
  readonly day: string;
  /** When the next UTC day starts, ready to say: "01:00 Lisbon time", or "00:00 UTC". */
  readonly resetsAt: string;
  /** How long until then, such as "14 h 48 min". */
  readonly resetsIn: string;
}

export async function dailyReset(userId: UserId, deps: Deps): Promise<DailyReset> {
  const now = deps.clock.now();
  const today = now.toZonedDateTimeISO("UTC").toPlainDate();
  const reset = today.add({ days: 1 }).toZonedDateTime("UTC").toInstant();
  const zone = userZone((await locate(userId, now, deps)).whereabouts);
  return {
    day: today.toString(),
    resetsAt:
      zone === null
        ? `${formatClock(reset.toZonedDateTimeISO("UTC"))} UTC`
        : `${formatClock(reset.toZonedDateTimeISO(zone))} ${cityName(zone)} time`,
    resetsIn: formatDuration(now.until(reset)),
  };
}
