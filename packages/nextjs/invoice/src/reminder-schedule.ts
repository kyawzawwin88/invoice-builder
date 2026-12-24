import { DAY_MS, dueDateOf } from "./status";
import type { REMINDER_SCHEDULES } from "./validation";

/** Days from the due date to the one reminder of each preset; null sends none. */
const DAYS_AFTER_DUE: Record<(typeof REMINDER_SCHEDULES)[number], number | null> = {
  none: null,
  "on-due": 0,
  "after-3": 3,
  "after-7": 7,
  "after-14": 14,
};
const TIMINGS = new Map(Object.entries(DAYS_AFTER_DUE));

/**
 * The start of the UTC day on which an invoice's reminder is scheduled, or null for no reminder.
 * A due date does not mean the invoice is issued (a numbered draft has one too), so a sender must
 * check that the invoice is issued and unpaid.
 */
export function reminderDayOf(
  reminderSchedule: string | null | undefined,
  dueDate: Date | null | undefined,
): Date | null {
  const days = TIMINGS.get(reminderSchedule ?? "") ?? null;
  if (days === null || !dueDate) return null;
  const dueDay = new Date(Math.floor(dueDate.getTime() / DAY_MS) * DAY_MS);
  return dueDateOf(dueDay, days);
}
