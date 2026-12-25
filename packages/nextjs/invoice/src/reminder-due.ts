import type { Db } from "mongodb";
import { remainingBalanceOf } from "./payment-rules";
import { reminderDayOf, reminderDueDays } from "./reminder-schedule";
import { OPEN_STATUSES } from "./status";
import type { InvoiceDoc } from "./store";

export interface ReminderCandidate {
  ownerId: string;
  invoiceId: string;
}

/** What a reminder says and who it is about, from one read of the invoice. */
export interface ReminderNotice {
  /** The reminder day, at 00:00 UTC. */
  day: Date;
  number: string;
  dueDate: Date;
  /** What is still owed, in minor units. */
  balance: number;
  currency: string;
  customerId: string;
  /** Absent on invoices issued before snapshots. */
  customerName?: string;
  sellerName: string;
}

const utcDay = (date: Date) => date.toISOString().slice(0, 10);

/**
 * The reminder due for the invoice today, or null: it must be issued, not void, numbered, still
 * owe something, and have today as its reminder day.
 */
export function reminderNoticeOf(doc: InvoiceDoc, now: Date): ReminderNotice | null {
  const day = reminderDayOf(doc.reminderSchedule, doc.dueDate);
  if (!day || utcDay(day) !== utcDay(now) || !OPEN_STATUSES.includes(doc.status) || !doc.number) {
    return null;
  }
  const balance = remainingBalanceOf(doc);
  if (balance <= 0) {
    return null;
  }
  const issued = doc.snapshot ?? doc;
  return {
    day,
    number: doc.number,
    // A reminder day exists only with a due date.
    dueDate: doc.dueDate as Date,
    balance,
    currency: issued.currency,
    customerId: issued.customerId,
    customerName: doc.snapshot?.customerName,
    sellerName: issued.sellerName ?? "",
  };
}

/** The one read across all owners of an app: which invoices may need a reminder today. */
export function createReminderStore(db: Db) {
  const invoices = db.collection<InvoiceDoc>("invoices");
  return {
    async ensureIndexes(): Promise<void> {
      await invoices.createIndex({ reminderSchedule: 1, dueDate: 1 });
    },

    async candidates(now: Date): Promise<ReminderCandidate[]> {
      const due = reminderDueDays(now).map(({ schedule, from, before }) => ({
        reminderSchedule: schedule,
        dueDate: { $gte: from, $lt: before },
      }));
      const found = await invoices
        .find({ $or: due, status: { $in: [...OPEN_STATUSES] } }, { projection: { ownerId: 1 } })
        .toArray();
      return found.map(({ _id, ownerId }) => ({ ownerId, invoiceId: _id.toHexString() }));
    },
  };
}

export interface ReminderServiceDeps {
  reminders: ReturnType<typeof createReminderStore>;
  invoices: { findOwned(id: string, ownerId: string): Promise<InvoiceDoc | null> };
  now?: () => Date;
}

export function createReminderService({ reminders, invoices, now = () => new Date() }: ReminderServiceDeps) {
  return {
    /** Unverified: each one must be read again with `notice` before anything is sent. */
    candidates: (): Promise<ReminderCandidate[]> => reminders.candidates(now()),

    /** Reads the owner's invoice again and judges it at the time of this read. */
    async notice(ownerId: string, invoiceId: string): Promise<ReminderNotice | null> {
      const doc = await invoices.findOwned(invoiceId, ownerId);
      return doc ? reminderNoticeOf(doc, now()) : null;
    },
  };
}

export type ReminderService = ReturnType<typeof createReminderService>;
