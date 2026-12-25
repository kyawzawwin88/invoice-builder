// @vitest-environment node
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { MAX_MESSAGE_BYTES } from "@invoice-builder/nextjs-queue";
import type { CallbackEvent, ParsedRow } from "./contracts";
import { createPaymentRecordService, type PaymentRecordDeps } from "./service";
import { createPaymentRecordStore, type PaymentRecordStore } from "./store";

const NOW = new Date("2026-03-10T12:00:00Z");
const settings = { dateFormat: "YYYY-MM-DD", currency: "USD" } as const;
const publish = vi.fn(async (destination: string, body: string) => void [destination, body]);

let server: MongoMemoryServer;
let client: MongoClient;
let store: PaymentRecordStore;

const service = (overrides: Partial<PaymentRecordDeps> = {}) =>
  createPaymentRecordService({
    store,
    publish,
    workerUrl: () => "http://worker/customers/csv",
    callbackUrl: () => "http://app/api/webhooks/payment-csv",
    now: () => NOW,
    ...overrides,
  });

const row = (n: number, extra: Partial<ParsedRow> = {}): ParsedRow => ({
  row: String(n), date: "2026-03-01", amount: "10", reference: "R", payer: "P", currency: "", ...extra,
});

const parsed = (jobId: string, ownerId: string, rows: ParsedRow[]): CallbackEvent =>
  ({ event: "payment.csv.import.parsed", jobId, ownerId, rows });

async function start(ownerId: string) {
  const started = await service().startImport(ownerId, "Date,Amount\n", ["date", "amount"], settings);
  if (!started.ok) throw new Error(started.error);
  return started.jobId;
}

/** Imports the rows for the owner and answers with what the owner is then shown. */
async function importRows(ownerId: string, rows: ParsedRow[]) {
  const jobId = await start(ownerId);
  await service().applyCallback(parsed(jobId, ownerId, rows));
  return { jobId, view: await service().status(ownerId, jobId) };
}

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  client = await new MongoClient(server.getUri()).connect();
  store = createPaymentRecordStore(client.db("payment_service_test"));
  await store.ensureIndexes();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

beforeEach(() => publish.mockClear());

describe("startImport", () => {
  it("queues the file for the worker", async () => {
    const jobId = await start("s1");
    expect(publish.mock.calls[0][0]).toBe("http://worker/customers/csv");
    expect(JSON.parse(publish.mock.calls[0][1])).toEqual({
      event: "payment.csv.import.requested",
      jobId,
      ownerId: "s1",
      callbackUrl: "http://app/api/webhooks/payment-csv",
      csv: "Date,Amount\n",
      mapping: ["date", "amount"],
    });
    expect(await service().status("s1", jobId)).toMatchObject({ status: "queued" });
  });

  it.each([
    ["a queue failure", { publish: async () => Promise.reject(new Error("secret")) }, "a,b", "could not be started"],
    ["a bad callback URL", { callbackUrl: () => "nope" }, "a,b", "could not be started"],
    ["an oversize message", {}, "x".repeat(MAX_MESSAGE_BYTES), "too large"],
  ])("fails with a fixed message on %s", async (_name, overrides, csv, message) => {
    const started = await service(overrides).startImport("s2", csv, ["date", "amount"], settings);
    expect(started).toEqual({ ok: false, error: expect.stringContaining(message) });
    expect(JSON.stringify(started)).not.toContain("secret");
    expect(publish).not.toHaveBeenCalled();
  });
});

describe("startImport with a failing database", () => {
  const notStarted = { ok: false, error: "The import could not be started. Try again." };
  const down = async () => Promise.reject(new Error("secret"));

  it("answers with the fixed message when the import cannot be created", async () => {
    const broken = { ...store, createImport: down };
    expect(await service({ store: broken }).startImport("d1", "a,b", ["date", "amount"], settings)).toEqual(notStarted);
    expect(publish).not.toHaveBeenCalled();
  });

  it("answers with the fixed message when a queue failure cannot be recorded", async () => {
    const failing = service({ store: { ...store, failImport: down }, publish: down });
    expect(await failing.startImport("d2", "a,b", ["date", "amount"], settings)).toEqual(notStarted);
  });
});

describe("applyCallback", () => {
  it("stores the valid rows and lists the skipped ones", async () => {
    const { view } = await importRows("a1", [row(2), row(3, { amount: "-1" })]);
    expect(view).toMatchObject({ status: "finished", created: 1, skipped: [{ row: 3, reasons: ["The amount must be greater than 0"] }] });
    expect(await service().list("a1")).toMatchObject([{ ownerId: "a1", amount: 1000, status: "to-review" }]);
  });

  it("keeps identical rows of one file and adds nothing when it is imported again", async () => {
    const file = [row(2), row(3)];
    expect((await importRows("a2", file)).view).toMatchObject({ created: 2, skipped: [] });
    expect((await importRows("a2", file)).view).toMatchObject({
      created: 0,
      skipped: [{ row: 2, reasons: ["Already imported"] }, { row: 3, reasons: ["Already imported"] }],
    });
    expect(await service().list("a2")).toHaveLength(2);
  });

  it("adds each record once under concurrent imports and duplicate deliveries", async () => {
    const file = Array.from({ length: 50 }, (_, index) => row(index + 2, { reference: `R${index}` }));
    const jobs = await Promise.all([start("a3"), start("a3")]);
    await Promise.all([...jobs, ...jobs].map((jobId) => service().applyCallback(parsed(jobId, "a3", file))));
    expect(await service().list("a3")).toHaveLength(50);
    const views = await Promise.all(jobs.map((jobId) => service().status("a3", jobId)));
    expect((views[0]?.created ?? 0) + (views[1]?.created ?? 0)).toBe(50);
  });

  it("ignores a second delivery of a finished import", async () => {
    const { jobId } = await importRows("a4", [row(2)]);
    await service().applyCallback(parsed(jobId, "a4", [row(2, { reference: "other" })]));
    expect(await service().list("a4")).toHaveLength(1);
  });

  it("resumes a delivery that failed part way, counting its own records as imported", async () => {
    const jobId = await start("a5");
    const broken = { ...store, finishImport: async () => Promise.reject(new Error("row P R 10")) };
    await expect(service({ store: broken }).applyCallback(parsed(jobId, "a5", [row(2)]))).rejects.toThrow(
      new Error("The payment import could not be applied"),
    );
    await service().applyCallback(parsed(jobId, "a5", [row(2)]));
    expect(await service().status("a5", jobId)).toMatchObject({ created: 1, skipped: [] });
  });

  it("finishes an import with no valid row without writing records", async () => {
    expect((await importRows("a6", [row(2, { date: "x" })])).view).toMatchObject({ status: "finished", created: 0 });
    expect(await service().list("a6")).toEqual([]);
  });

  it("records the worker's failure once", async () => {
    const jobId = await start("a7");
    const failed: CallbackEvent = { event: "payment.csv.import.failed", jobId, ownerId: "a7", reason: "The file could not be read" };
    await service().applyCallback(failed);
    await service().applyCallback(parsed(jobId, "a7", [row(2)]));
    expect(await service().status("a7", jobId)).toMatchObject({ status: "failed", failureMessage: "The file could not be read" });
    expect(await service().list("a7")).toEqual([]);
  });
});

describe("owner scoping and deadlines", () => {
  it("reads and changes nothing for another owner or an unknown id", async () => {
    const jobId = await start("o1");
    await service().applyCallback(parsed(jobId, "intruder", [row(2)]));
    await service().applyCallback({ event: "payment.csv.import.failed", jobId, ownerId: "intruder", reason: "x" });
    await service().applyCallback({ event: "payment.csv.import.failed", jobId: "bad", ownerId: "o1", reason: "x" });
    await service().applyCallback(parsed("bad", "o1", [row(2)]));
    expect(await service().status("intruder", jobId)).toBeNull();
    expect(await service().status("o1", "bad")).toBeNull();
    expect(await service().status("o1", jobId)).toMatchObject({ status: "queued" });
    expect(await service().list("intruder")).toEqual([]);
  });

  it("shows an import that stayed queued too long as failed", async () => {
    const jobId = await start("o2");
    const later = service({ now: () => new Date(NOW.getTime() + 11 * 60 * 1000) });
    expect(await later.status("o2", jobId)).toEqual({ status: "failed", failureMessage: "The import took too long. Try again." });
  });

  it("writes only its own two collections, so no invoice can change", async () => {
    await importRows("o3", [row(2)]);
    const names = (await client.db("payment_service_test").listCollections().toArray()).map(({ name }) => name);
    expect(names.sort()).toEqual(["payment_record_imports", "payment_records"]);
  });

  it("uses the current time by default", async () => {
    const real = createPaymentRecordService({ store, publish, workerUrl: () => "http://w", callbackUrl: () => "http://app" });
    const started = await real.startImport("o4", "a,b", ["date", "amount"], settings);
    expect(started.ok).toBe(true);
  });
});
