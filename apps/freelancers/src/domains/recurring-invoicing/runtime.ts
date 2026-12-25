import { RECURRING_ERRORS } from "./messages";
import { createInvoiceRuntime } from "@invoice-builder/nextjs-invoice";
import { createPaymentsRuntime, type InvoiceCharge, type OwnsCustomer } from "@invoice-builder/nextjs-payments";
import { createWorkspaceServices } from "@invoice-builder/nextjs-workspace";
import { MongoClient } from "mongodb";
import { emptySummary, runDueAutopay, type AutopayRunSummary, type DraftSeries } from "./autopay-run";
import { templateText } from "./schedule-form";
import { createScheduleStore, periodOf, validateSchedule, type Schedule, type ScheduleInput } from "./schedule";
import { app } from "./entry";

type Env = Readonly<Record<string, string | undefined>>;
type Saved = { ok: true; id: string } | { ok: false; error: string };
type Holder = Record<symbol, Promise<MongoClient> | undefined>;

const RUNTIME = Symbol.for(`invoice-builder.${app.id}.recurring.runtime`);
const SCHEDULE_ID = /^[0-9a-f]{24}$/;
export const GONE = RECURRING_ERRORS.en.gone;
const payments = createPaymentsRuntime(app.id);

async function connect(env: Env): Promise<MongoClient> {
  if (!env.MONGODB_URI) {
    throw new Error("Missing required environment variable MONGODB_URI");
  }
  return new MongoClient(env.MONGODB_URI).connect();
}

/** This app's own database, the same one its customers and invoices use. */
async function schedules(env: Env) {
  const holder = globalThis as unknown as Holder;
  const pending = (holder[RUNTIME] ??= connect(env));
  try {
    return createScheduleStore((await pending).db(`${env.MONGODB_DB || "invoice_builder"}_${app.id}`));
  } catch (error) {
    delete holder[RUNTIME];
    throw error;
  }
}

/** A schedule may only be for a customer the owner has, as the customer pages decide it. */
const ownsCustomer: OwnsCustomer = async (ownerId, customerId) =>
  (await (await createWorkspaceServices(app.id).getCustomerService()).get(ownerId, customerId)) !== null;

export interface ScheduledRunSummary extends AutopayRunSummary {
  owners: number;
  /** Owners whose run threw; the next delivery runs them again, which cannot charge twice. */
  failedOwners: number;
}

/** Setting up, editing and reading the owner's own schedules. */
function createScheduleMethods(env: Env, now: () => Date, owns: OwnsCustomer) {
  return {
    async addSchedule(ownerId: string, input: ScheduleInput): Promise<Saved> {
      const error = validateSchedule(input);
      if (error) {
        return { ok: false, error };
      }
      if (!(await owns(ownerId, input.customerId))) {
        return { ok: false, error: RECURRING_ERRORS.en.customer };
      }
      return { ok: true, id: await (await schedules(env)).add(ownerId, input) };
    },

    /** Edits one of the customer's schedules. */
    async updateSchedule(ownerId: string, id: string, edit: ScheduleInput): Promise<Saved> {
      const error = validateSchedule(edit);
      if (error) {
        return { ok: false, error };
      }
      const found = SCHEDULE_ID.test(id) && (await (await schedules(env)).update(ownerId, id, edit));
      return found ? { ok: true, id } : { ok: false, error: GONE };
    },

    /** Pauses or resumes one of the customer's schedules; the scheduled run leaves a paused one out. */
    async setSchedulePaused(ownerId: string, customerId: string, id: string, paused: boolean): Promise<Saved> {
      const found = SCHEDULE_ID.test(id) && (await (await schedules(env)).setPaused(ownerId, customerId, id, paused, now()));
      return found ? { ok: true, id } : { ok: false, error: GONE };
    },

    /** One of the customer's schedules as stored, which says whether it is a template. */
    async getSchedule(ownerId: string, customerId: string, id: string): Promise<Schedule | undefined> {
      return SCHEDULE_ID.test(id) ? (await schedules(env)).get(ownerId, customerId, id) : undefined;
    },

    /** Stops future charges. Removing one that is already gone changes nothing. */
    async removeSchedule(ownerId: string, customerId: string, id: string): Promise<void> {
      if (SCHEDULE_ID.test(id)) {
        await (await schedules(env)).remove(ownerId, customerId, id, now());
      }
    },

    /** What the owner has set up for one customer, next due first. */
    async listSchedules(ownerId: string, customerId: string): Promise<Schedule[]> {
      return (await schedules(env)).listForCustomer(ownerId, customerId);
    },
  };
}

/** The series' defaults go through the invoice rules as if the owner had typed them. */
export function createSeriesDraft(env: Env, owns: OwnsCustomer): DraftSeries {
  const invoices = createInvoiceRuntime(app.id, owns);
  return async (ownerId, { id, customerId, currency, nextDueAt, defaults }) => {
    const { fields, lineItems } = templateText(customerId, currency, defaults);
    const source = { seriesId: id, period: periodOf(nextDueAt) };
    return (await invoices.getInvoiceService(env)).createForSeries(ownerId, source, fields, lineItems);
  };
}

/** Recurring invoices of the freelancers app: a schedule, and the run that drafts and charges what is due. */
export function createRecurringService(
  env: Env = process.env,
  now = () => new Date(),
  owns: OwnsCustomer = ownsCustomer,
) {
  const draft = createSeriesDraft(env, owns);
  const recurring = {
    ...createScheduleMethods(env, now, owns),

    async runDue(ownerId: string): Promise<AutopayRunSummary> {
      const service = await payments.getPaymentsService(env);
      const charge = (owner: string, request: InvoiceCharge) => service.charge(owner, request);
      return runDueAutopay(ownerId, now(), await schedules(env), charge, draft);
    },

    /**
     * What the scheduled trigger runs: every owner with something due, each on their own. One
     * owner's failure does not stop the others; the totals say how many failed.
     */
    async runAllDue(): Promise<ScheduledRunSummary> {
      const total: ScheduledRunSummary = { ...emptySummary(), owners: 0, failedOwners: 0 };
      for (const ownerId of await (await schedules(env)).dueOwners(now())) {
        total.owners++;
        try {
          const summary = await recurring.runDue(ownerId);
          for (const key of Object.keys(summary) as (keyof AutopayRunSummary)[]) {
            total[key] += summary[key];
          }
        } catch {
          total.failedOwners++;
        }
      }
      return total;
    },
  };
  return recurring;
}
