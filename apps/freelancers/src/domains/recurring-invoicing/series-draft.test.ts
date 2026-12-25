// @vitest-environment node
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceRuntime, invoiceDbName } from "@invoice-builder/nextjs-invoice";
import { createPaymentsRuntime, localCharges } from "@invoice-builder/nextjs-payments";
import { runDueAutopay } from "./autopay-run";
import { createRecurringService, createSeriesDraft } from "./runtime";
import { createScheduleStore } from "./schedule";
import { toTemplateInput } from "./template-input";
import { readScheduleForm } from "./schedule-form";
import { templateForm } from "./template-test-support";

const APP = "freelancers";
const march = () => new Date("2026-03-20T00:00:00Z");
const april = () => new Date("2026-04-20T00:00:00Z");
/** Customers ending in `0` are not the owner's, so their series cannot be drafted. */
const owns = async (_owner: string, customerId: string) => !customerId.endsWith("0");
const invoiceRuntime = createInvoiceRuntime(APP, owns);

let server: MongoMemoryServer;
let client: MongoClient;
let env: Record<string, string>;

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  env = { MONGODB_URI: server.getUri(), MONGODB_DB: "drafts" };
  client = await new MongoClient(server.getUri()).connect();
});

afterAll(async () => {
  await client.close();
  await invoiceRuntime.closeInvoiceRuntime();
  await createPaymentsRuntime(APP).closePaymentsRuntime();
  const holder = globalThis as unknown as Record<symbol, Promise<MongoClient> | undefined>;
  await (await holder[Symbol.for("invoice-builder.freelancers.recurring.runtime")])?.close();
  await server.stop();
});

const invoices = () => client.db(invoiceDbName(APP, env)).collection("invoices");
const scheduleStore = () => createScheduleStore(client.db(`drafts_${APP}`));
const draftsOf = (ownerId: string) => invoices().find({ ownerId }).sort({ "recurringSource.period": 1 }).toArray();
const payments = () => createPaymentsRuntime(APP, async () => true).getPaymentsService(env);
const chargesOf = (seriesId: string) => localCharges().filter((c) => c.idempotencyKey.startsWith(seriesId));
const summary = (counts: object) => ({
  succeeded: 0, failed: 0, skipped: 0, pending: 0, draftsCreated: 0, draftsFailed: 0, ...counts,
});

/** A series saved through the template form, as the page saves it. */
async function addSeries(ownerId: string, customerId = "b".repeat(24)): Promise<string> {
  const form = templateForm();
  const parsed = toTemplateInput(customerId, readScheduleForm(form), form, { language: "en", term: "client" });
  if (!parsed.ok) {
    throw new Error("the fixture form must be valid");
  }
  return scheduleStore().add(ownerId, parsed.input);
}

const nextDue = async (ownerId: string, id: string) =>
  (await scheduleStore().get(ownerId, "b".repeat(24), id))!.nextDueAt.toISOString().slice(0, 10);

const enableAutopay = async (ownerId: string) =>
  (await payments()).enable(ownerId, "b".repeat(24), { setupToken: "tok_visa", consent: "on" });

describe("Generate a draft for each due series period", () => {
  it("Due series: drafts the saved defaults, with the series amount and no number", async () => {
    const id = await addSeries("due");
    const service = createRecurringService(env, march, owns);
    expect(await service.runDue("due")).toEqual(summary({ skipped: 1, draftsCreated: 1 }));
    const [draft] = await draftsOf("due");
    expect(draft).toMatchObject({
      status: "draft",
      customerId: "b".repeat(24),
      currency: "USD",
      taxRate: 7,
      paymentTerms: 14,
      sellerName: "Kim Studio",
      sellerBillingAddress: "1 Main St",
      billingAddress: "2 Side Rd\nBangkok",
      language: "en",
      reminderSchedule: "after-3",
      lineItems: [
        { description: "Hosting", quantity: 2, unitPrice: 10.25 },
        { description: "Support", quantity: 1.5, unitPrice: 40 },
      ],
      recurringSource: { seriesId: id, period: "2026-03" },
    });
    expect(draft.totals.total).toBe((await scheduleStore().get("due", "b".repeat(24), id))!.amountMinor);
    expect(draft.number).toBeUndefined();
    expect(draft.issuedAt).toBeUndefined();
  });

  it("Not due, paused or removed: no draft", async () => {
    await addSeries("idle");
    expect(await createRecurringService(env, () => new Date("2026-03-01T00:00:00Z"), owns).runDue("idle")).toEqual(summary({}));
    const paused = await addSeries("idle");
    const removed = await addSeries("idle");
    await client.db(`drafts_${APP}`).collection("recurring_schedules").updateMany({ ownerId: "idle" }, { $set: { pausedAt: march() } });
    await scheduleStore().remove("idle", "b".repeat(24), removed, march());
    expect(await createRecurringService(env, march, owns).runDue("idle")).toEqual(summary({}));
    expect(await nextDue("idle", paused)).toBe("2026-03-15");
    expect(await draftsOf("idle")).toEqual([]);
  });

  it("Schedule without defaults: no draft, and it advances only once charged", async () => {
    const id = await scheduleStore().add("plain", {
      customerId: "b".repeat(24),
      amountMinor: 4200,
      currency: "USD",
      intervalMonths: 1,
      nextDueAt: new Date("2026-03-15T00:00:00Z"),
    });
    const service = createRecurringService(env, march, owns);
    expect(await service.runDue("plain")).toEqual(summary({ skipped: 1 }));
    expect(await nextDue("plain", id)).toBe("2026-03-15");
    await enableAutopay("plain");
    expect(await service.runDue("plain")).toEqual(summary({ succeeded: 1 }));
    expect(await nextDue("plain", id)).toBe("2026-04-15");
    expect(await draftsOf("plain")).toEqual([]);
  });
});

describe("One draft per series and period", () => {
  /** A run that stops after the draft is made and before the series advances. */
  async function stoppedRun(ownerId: string) {
    const stop = async () => {
      throw new Error("stopped");
    };
    const run = runDueAutopay(ownerId, march(), scheduleStore(), stop, createSeriesDraft(env, owns));
    await expect(run).rejects.toThrow("stopped");
  }

  it("Retry after a partial run: reuses the draft, keeps its edits and advances once", async () => {
    const id = await addSeries("retry");
    await stoppedRun("retry");
    expect(await nextDue("retry", id)).toBe("2026-03-15");
    const [draft] = await draftsOf("retry");

    // Edited draft: saved through the invoice service before the retry.
    const service = await invoiceRuntime.getInvoiceService(env);
    const fields = (await service.get("retry", draft._id.toHexString()))!;
    await service.update("retry", draft._id.toHexString(), { ...fields, billingAddress: "Edited" }, [
      { description: "Changed", quantity: "1", unitPrice: "5" },
    ]);

    const recurring = createRecurringService(env, march, owns);
    expect(await recurring.runDue("retry")).toEqual(summary({ skipped: 1 }));
    expect(await recurring.runDue("retry")).toEqual(summary({}));
    expect(await nextDue("retry", id)).toBe("2026-04-15");
    const after = await draftsOf("retry");
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ _id: draft._id, billingAddress: "Edited", lineItems: [{ description: "Changed" }] });
  });

  it("Concurrent runs: one draft and one charge", async () => {
    const id = await addSeries("race");
    await enableAutopay("race");
    const service = createRecurringService(env, march, owns);
    const runs = await Promise.all([service.runDue("race"), service.runDue("race"), service.runDue("race")]);
    expect(runs.reduce((total, run) => total + run.draftsCreated, 0)).toBe(1);
    expect(runs.every((run) => run.draftsFailed === 0)).toBe(true);
    expect(await draftsOf("race")).toHaveLength(1);
    expect(chargesOf(id)).toHaveLength(1);
    expect(await nextDue("race", id)).toBe("2026-04-15");
  });

  it("Next period: a new draft", async () => {
    const id = await addSeries("next");
    await createRecurringService(env, march, owns).runDue("next");
    expect(await createRecurringService(env, april, owns).runDue("next")).toEqual(summary({ skipped: 1, draftsCreated: 1 }));
    expect((await draftsOf("next")).map((draft) => draft.recurringSource)).toEqual([
      { seriesId: id, period: "2026-03" },
      { seriesId: id, period: "2026-04" },
    ]);
  });
});

describe("Drafts do not depend on autopay", () => {
  it("Autopay off: drafted, not charged, moved on, and never charged for that period later", async () => {
    const id = await addSeries("off");
    const service = createRecurringService(env, march, owns);
    expect(await service.runDue("off")).toEqual(summary({ skipped: 1, draftsCreated: 1 }));
    expect(await nextDue("off", id)).toBe("2026-04-15");
    await enableAutopay("off");
    expect(await service.runDue("off")).toEqual(summary({}));
    expect(chargesOf(id)).toEqual([]);
  });

  it("Pending charge: keeps the period, and the next run reuses the draft", async () => {
    const id = await addSeries("slow");
    await enableAutopay("slow");
    const holder = globalThis as unknown as Record<symbol, { charge: () => Promise<never> }>;
    const down = vi
      .spyOn(holder[Symbol.for("invoice-builder.payments.local-provider")], "charge")
      .mockRejectedValueOnce(new Error("unreachable"));
    const service = createRecurringService(env, march, owns);
    expect(await service.runDue("slow")).toEqual(summary({ pending: 1, draftsCreated: 1 }));
    expect(await nextDue("slow", id)).toBe("2026-03-15");
    down.mockRestore();
    expect(await service.runDue("slow")).toEqual(summary({ succeeded: 1 }));
    expect(await nextDue("slow", id)).toBe("2026-04-15");
    expect(await draftsOf("slow")).toHaveLength(1);
  });
});

describe("Isolate draft failures", () => {
  it("One series fails: the others are handled, and it is neither charged nor advanced", async () => {
    const lost = "a".repeat(23) + "0";
    const bad = await addSeries("mixed", lost);
    const good = await addSeries("mixed");
    await addSeries("other");
    await (await payments()).enable("mixed", lost, { setupToken: "tok_visa", consent: "on" });

    const total = await createRecurringService(env, march, owns).runAllDue();
    expect(total).toMatchObject({ draftsFailed: 1, failedOwners: 0 });
    expect(await nextDue("mixed", good)).toBe("2026-04-15");
    expect(await draftsOf("mixed")).toHaveLength(1);
    expect(await draftsOf("other")).toHaveLength(1);
    expect(chargesOf(bad)).toEqual([]);
    expect((await scheduleStore().get("mixed", lost, bad))!.nextDueAt.toISOString()).toBe("2026-03-15T00:00:00.000Z");
  });

  it("counts a draft that throws", async () => {
    await addSeries("broken");
    const run = await runDueAutopay("broken", march(), scheduleStore(), vi.fn(), async () => {
      throw new Error("database down");
    });
    expect(run).toEqual(summary({ draftsFailed: 1 }));
  });
});
