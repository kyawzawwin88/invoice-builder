import type { DraftDetails } from "@invoice-builder/nextjs-invoice/views";
import { ObjectId, type Collection, type Db } from "mongodb";

/** What the series' invoices contain; the currency and customer live on the schedule itself. */
export type TemplateDefaults = Omit<DraftDetails, "customerId" | "currency">;

/**
 * One recurring series: a customer, an amount and how often it falls due. The schedule
 * id doubles as the invoice id in the charge key, together with the billing period.
 */
export interface ScheduleDoc {
  ownerId: string;
  customerId: string;
  amountMinor: number;
  currency: string;
  intervalMonths: number;
  nextDueAt: Date;
  /** What it is for, such as `Website hosting`; absent on schedules saved before names existed. */
  name?: string;
  /** Set while paused; absent or null means active. */
  pausedAt?: Date | null;
  /** Set once removed. The record stays, because past charges refer to its id. */
  removedAt?: Date;
  /**
   * Present on a series template, whose amount is the total of these. Absent on a schedule saved
   * with a typed amount only, which never gains them.
   */
  defaults?: TemplateDefaults;
}

export interface Schedule extends ScheduleDoc {
  id: string;
}

/** The billing period of a due date, such as `2026-03`; UTC so every server agrees. */
export function periodOf(due: Date): string {
  return due.toISOString().slice(0, 7);
}

/** The due date after `from`, a whole number of months later, clamped to the month's last day. */
export function addMonths(from: Date, months: number): Date {
  const next = new Date(
    Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + months, 1, from.getUTCHours(), from.getUTCMinutes()),
  );
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(from.getUTCDate(), lastDay));
  return next;
}

/** The first due date from today on. Counted from the original date, so the day of the month is kept. */
export function skipMissed(due: Date, intervalMonths: number, now: Date): Date {
  const today = new Date(now.toISOString().slice(0, 10));
  let next = due;
  for (let periods = 1; next < today; periods++) {
    next = addMonths(due, periods * intervalMonths);
  }
  return next;
}

export type ScheduleInput = Pick<ScheduleDoc, "customerId" | "amountMinor" | "currency" | "intervalMonths" | "nextDueAt" | "name" | "defaults">;

const MAX_NAME = 80;

/** Every schedule problem, keyed by the form field that carries the value. */
export interface ScheduleErrors {
  customerId?: string;
  amount?: string;
  currency?: string;
  intervalMonths?: string;
  name?: string;
  nextDue?: string;
}

export function scheduleErrors(input: ScheduleInput): ScheduleErrors {
  const errors: ScheduleErrors = {};
  if (!/^[0-9a-f]{24}$/.test(input.customerId)) {
    errors.customerId = "Choose one of your customers";
  }
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) {
    errors.amount = "The amount must be a positive whole number of minor units";
  }
  if (!/^[A-Z]{3}$/.test(input.currency)) {
    errors.currency = "The currency must be a three-letter code";
  }
  if (!Number.isInteger(input.intervalMonths) || input.intervalMonths < 1 || input.intervalMonths > 12) {
    errors.intervalMonths = "The interval must be 1 to 12 months";
  }
  if ((input.name ?? "").length > MAX_NAME) {
    errors.name = `The name can have up to ${MAX_NAME} characters`;
  }
  if (Number.isNaN(input.nextDueAt.getTime())) {
    errors.nextDue = "The first due date is not a date";
  }
  return errors;
}

/** The first problem, or null. */
export function validateSchedule(input: ScheduleInput): string | null {
  return Object.values(scheduleErrors(input))[0] ?? null;
}

/** Matches a missing field too, so schedules saved before pausing and removal existed stay active. */
const KEPT = { removedAt: null };
const ACTIVE = { ...KEPT, pausedAt: null };

/** The owner-scoped reads, and the one across owners that the scheduled run starts from. */
function createScheduleReads(schedules: Collection) {
  async function find(filter: Record<string, unknown>): Promise<Schedule[]> {
    const docs = await schedules.find(filter).sort({ nextDueAt: 1, _id: 1 }).toArray();
    return docs.map(({ _id, ...doc }) => ({ ...(doc as unknown as ScheduleDoc), id: _id.toHexString() }));
  }

  return {
    /** One of the customer's schedules, or undefined when it is gone or not the owner's. */
    async get(ownerId: string, customerId: string, id: string): Promise<Schedule | undefined> {
      return (await find({ ...KEPT, _id: new ObjectId(id), ownerId, customerId }))[0];
    },

    /** Every owner with a schedule due at or before `now`; the scheduled run charges for each in turn. */
    async dueOwners(now: Date): Promise<string[]> {
      return (await schedules.distinct("ownerId", { ...ACTIVE, nextDueAt: { $lte: now } })) as string[];
    },

    /** The owner's active schedules due at or before `now`, oldest first. */
    due(ownerId: string, now: Date): Promise<Schedule[]> {
      return find({ ...ACTIVE, ownerId, nextDueAt: { $lte: now } });
    },

    /** Every schedule the owner keeps for one customer, paused ones included, next due first. */
    listForCustomer(ownerId: string, customerId: string): Promise<Schedule[]> {
      return find({ ...KEPT, ownerId, customerId });
    },

  };
}

/** Pausing and resuming, the only writes that change the paused state. */
function createPauseWrites(schedules: Collection) {
  /**
   * Sets the paused state and nothing else, apart from the due date a resume moves past the missed periods. Asking for the
   * state it is already in changes nothing. False when the schedule is gone or not this owner's and customer's.
   */
  async function setPaused(ownerId: string, customerId: string, id: string, paused: boolean, now: Date): Promise<boolean> {
    const kept = { ...KEPT, _id: new ObjectId(id), ownerId, customerId };
    const saved = await schedules.findOne(kept);
    if (!saved) {
      return false;
    }
    if (Boolean(saved.pausedAt) === paused) {
      return true;
    }
    const { pausedAt = null, nextDueAt, intervalMonths } = saved;
    const change = paused ? { pausedAt: now } : { pausedAt: null, nextDueAt: skipMissed(nextDueAt, intervalMonths, now) };
    // Written only over what was just read; after a change in between, it reads again.
    const result = await schedules.updateOne({ ...kept, pausedAt, nextDueAt, intervalMonths }, { $set: change });
    return result.matchedCount === 1 || setPaused(ownerId, customerId, id, paused, now);
  }

  return { setPaused };
}

/** Recurring schedules live in this app's own database and every access is scoped to the owner. */
export function createScheduleStore(db: Db) {
  const schedules = db.collection("recurring_schedules");

  return {
    ...createScheduleReads(schedules),
    ...createPauseWrites(schedules),

    async add(ownerId: string, input: ScheduleInput): Promise<string> {
      const { insertedId } = await schedules.insertOne({ ownerId, ...input });
      return insertedId.toHexString();
    },

    /** Saves an edit. It never writes the paused state, so a form opened before a pause or resume cannot undo it. */
    async update(ownerId: string, id: string, { customerId, defaults, ...edit }: ScheduleInput): Promise<boolean> {
      const kept = { ...KEPT, _id: new ObjectId(id), ownerId, customerId };
      const saved = await schedules.findOne(kept);
      // An edit of the other kind would move the amount away from what it was computed or typed from.
      if (!saved || Boolean(saved.defaults) !== Boolean(defaults)) {
        return false;
      }
      // A template takes its defaults in the same write as its amount.
      const template = defaults ? { defaults } : {};
      const result = await schedules.updateOne(kept, { $set: { ...edit, ...template } });
      return result.matchedCount === 1;
    },

    /** Ends the schedule. It leaves every list and run; its record and past charges stay. */
    async remove(ownerId: string, customerId: string, id: string, now: Date): Promise<void> {
      await schedules.updateOne({ ...KEPT, _id: new ObjectId(id), ownerId, customerId }, { $set: { removedAt: now } });
    },

    /** Moves the schedule past the period just handled; only when it still points at that period. */
    async advance(ownerId: string, schedule: Schedule): Promise<boolean> {
      const result = await schedules.updateOne(
        { _id: new ObjectId(schedule.id), ownerId, nextDueAt: schedule.nextDueAt },
        { $set: { nextDueAt: addMonths(schedule.nextDueAt, schedule.intervalMonths) } },
      );
      return result.modifiedCount === 1;
    },
  };
}

export type ScheduleStore = ReturnType<typeof createScheduleStore>;
