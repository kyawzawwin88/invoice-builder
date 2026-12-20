import { createPaymentsRuntime } from "@invoice-builder/nextjs-payments";
import { MongoClient } from "mongodb";
import { runDueAutopay, type AutopayRunSummary } from "./autopay-run";
import { createScheduleStore, validateSchedule, type ScheduleInput } from "./schedule";
import { app } from "./entry";

type Env = Readonly<Record<string, string | undefined>>;
type Holder = Record<symbol, Promise<MongoClient> | undefined>;

const RUNTIME = Symbol.for(`invoice-builder.${app.id}.recurring.runtime`);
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

/** Recurring invoices of the freelancers app: a schedule, and the run that charges what is due. */
export function createRecurringService(env: Env = process.env, now = () => new Date()) {
  return {
    async addSchedule(ownerId: string, input: ScheduleInput): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
      const error = validateSchedule(input);
      return error ? { ok: false, error } : { ok: true, id: await (await schedules(env)).add(ownerId, input) };
    },

    async runDue(ownerId: string): Promise<AutopayRunSummary> {
      const service = await payments.getPaymentsService(env);
      return runDueAutopay(ownerId, now(), await schedules(env), (owner, request) => service.charge(owner, request));
    },
  };
}
