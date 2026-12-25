// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoicePdfService, PDF_STALE_AFTER_MS } from "./pdf-service";
import { createPdfJobStore } from "./pdf-store";
import { issuedDoc, OWNER, seed } from "./pdf-test-support";
import { createInvoiceStore } from "./store";
import { startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;
let clock: number;
let attempts = 0;
const publish = vi.fn<(destination: string, body: string) => Promise<void>>();

const service = (callbackUrl = () => "https://app.test/api/webhooks/invoice-pdf") =>
  createInvoicePdfService({
    invoices: createInvoiceStore(db),
    jobs: createPdfJobStore(db),
    publish,
    workerUrl: () => "https://worker.test/invoices/pdf",
    callbackUrl,
    now: () => new Date(clock),
    newAttemptId: () => `attempt-${++attempts}`,
  });

const jobs = () => db.collection("invoicePdfJobs").find().toArray();
const sent = (call = 0) => JSON.parse(publish.mock.calls[call][1]);
const generated = (invoiceId: string, attemptId: string, pdf = "%PDF-1", ownerId = OWNER) =>
  ({ event: "invoice.pdf.generated", invoiceId, ownerId, attemptId, pdfBase64: Buffer.from(pdf).toString("base64") }) as const;
const failed = (invoiceId: string, attemptId: string) =>
  ({ event: "invoice.pdf.failed", invoiceId, ownerId: OWNER, attemptId, reason: "It broke." }) as const;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("pdf");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

beforeEach(async () => {
  await db.dropDatabase();
  await createPdfJobStore(db).ensureIndexes();
  clock = Date.parse("2026-03-02T00:00:00Z");
  attempts = 0;
  publish.mockReset().mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

describe("requesting a PDF", () => {
  it("stores a pending job and publishes one request built from the issued values", async () => {
    const id = await seed(db);
    expect(await service().view(OWNER, id)).toEqual({ status: "none" });
    expect(await service().request(OWNER, id.toUpperCase())).toEqual({ ok: true });
    expect(await service().view(OWNER, id)).toEqual({ status: "pending" });
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish.mock.calls[0][0]).toBe("https://worker.test/invoices/pdf");
    expect(sent()).toEqual({
      event: "invoice.pdf.requested",
      invoiceId: id,
      ownerId: OWNER,
      attemptId: "attempt-1",
      callbackUrl: "https://app.test/api/webhooks/invoice-pdf",
      invoice: {
        number: "INV-1",
        issuedAt: "2026-03-01T00:00:00.000Z",
        dueDate: "2026-03-31T00:00:00.000Z",
        sellerName: "Seller",
        sellerBillingAddress: "1 Road",
        customerName: "Acme",
        billingAddress: "2 Road",
        currency: "USD",
        paymentTerms: 30,
        taxRate: null,
        lineItems: [{ description: "Work", quantity: 2, unitPrice: 5 }],
        totals: { subtotal: 1000, tax: 0, total: 1000 },
      },
    });
  });
});

describe("refusing a PDF request", () => {
  it.each([
    ["a draft", { status: "draft" }, "Issue the invoice"],
    ["a void invoice", { status: "void" }, "void invoice"],
    ["no snapshot", { snapshot: undefined }, "without the stored details"],
    ["no number", { number: null }, "without the stored details"],
    ["no issue date", { issuedAt: null }, "without the stored details"],
    ["no due date", { dueDate: null }, "without the stored details"],
  ] as const)("refuses %s and creates nothing", async (_name, overrides, message) => {
    const id = await seed(db, overrides);
    expect(await service().view(OWNER, id)).toBeNull();
    expect(await service().request(OWNER, id)).toEqual({ ok: false, error: expect.stringContaining(message) });
    expect(await jobs()).toEqual([]);
    expect(publish).not.toHaveBeenCalled();
  });

  it("answers another user's invoice like a missing one", async () => {
    const id = await seed(db);
    const notFound = { ok: false, error: "Invoice not found." };
    expect(await service().request("intruder", id)).toEqual(notFound);
    expect(await service().request(OWNER, new ObjectId().toHexString())).toEqual(notFound);
    expect(await service().view("intruder", id)).toBeNull();
    expect(await jobs()).toEqual([]);
    expect(publish).not.toHaveBeenCalled();
  });

  it("creates one job and publishes once for concurrent requests", async () => {
    const id = await seed(db);
    const results = await Promise.all([service().request(OWNER, id), service().request(OWNER, id)]);
    expect(results).toEqual([{ ok: true }, { ok: true }]);
    expect(await jobs()).toHaveLength(1);
    expect(publish).toHaveBeenCalledTimes(1);
  });
});

describe("publishing failures", () => {
  it("marks the attempt failed and shows fixed words only", async () => {
    const id = await seed(db);
    publish.mockRejectedValueOnce(new Error("token abc rejected"));
    const error = "The PDF could not be queued.";
    expect(await service().request(OWNER, id)).toEqual({ ok: false, error });
    expect(await service().view(OWNER, id)).toEqual({ status: "failed", message: error });
  });

  it("treats missing configuration the same way", async () => {
    const id = await seed(db);
    const unconfigured = service(() => {
      throw new Error("Missing required environment variable INVOICE_PDF_CALLBACK_BASE_URL");
    });
    expect(await unconfigured.request(OWNER, id)).toEqual({ ok: false, error: "The PDF could not be queued." });
    expect(publish).not.toHaveBeenCalled();
  });

  it("refuses a request over 1 MB before publishing it", async () => {
    const snapshot = { ...issuedDoc().snapshot!, sellerName: "x".repeat(1_000_000) };
    const id = await seed(db, { snapshot });
    const error = "The invoice is too large to turn into a PDF.";
    expect(await service().request(OWNER, id)).toEqual({ ok: false, error });
    expect(publish).not.toHaveBeenCalled();
    expect(await service().view(OWNER, id)).toEqual({ status: "failed", message: error });
  });
});

describe("answers and retries", () => {
  it("applies a generated answer once and keeps the ready PDF", async () => {
    const id = await seed(db);
    await service().request(OWNER, id);
    expect(await service().applyCallback(generated(id, "attempt-1"))).toBe("applied");
    expect(await service().applyCallback(generated(id, "attempt-1", "other"))).toBe("ignored");
    expect(await service().applyCallback(failed(id, "attempt-1"))).toBe("ignored");
    clock += PDF_STALE_AFTER_MS;
    expect(await service().request(OWNER, id)).toEqual({ ok: true });
    expect(publish).toHaveBeenCalledTimes(1);
    expect(await service().view(OWNER, id)).toEqual({ status: "ready" });
    expect((await service().download(OWNER, id))?.pdf.toString()).toBe("%PDF-1");
  });

  it("retries a failed job as the same job with a new attempt", async () => {
    const id = await seed(db);
    await service().request(OWNER, id);
    await service().applyCallback(failed(id, "attempt-1"));
    expect(await service().view(OWNER, id)).toEqual({ status: "failed", message: "It broke." });
    const [before] = await jobs();
    await Promise.all([service().request(OWNER, id), service().request(OWNER, id)]);
    const [after, ...others] = await jobs();
    expect(others).toEqual([]);
    expect(after._id).toEqual(before._id);
    expect(after.status).toBe("pending");
    expect(publish).toHaveBeenCalledTimes(2);
    expect(sent(1).attemptId).toBe(after.attemptId);
    expect(after.attemptId).not.toBe("attempt-1");
    expect(after.failureMessage).toBeUndefined();
  });

  it("shows a job pending for 5 minutes as failed and lets it be retried, ignoring the late answer", async () => {
    const id = await seed(db);
    await service().request(OWNER, id);
    clock += PDF_STALE_AFTER_MS - 1;
    expect(await service().view(OWNER, id)).toEqual({ status: "pending" });
    await service().request(OWNER, id);
    expect(publish).toHaveBeenCalledTimes(1);
    clock += 1;
    expect(await service().view(OWNER, id)).toEqual({ status: "failed", message: "The PDF took too long." });
    await service().request(OWNER, id);
    expect(publish).toHaveBeenCalledTimes(2);
    expect(await service().applyCallback(generated(id, "attempt-1"))).toBe("ignored");
    expect(await service().applyCallback(failed(id, "attempt-1"))).toBe("ignored");
    expect(await service().view(OWNER, id)).toEqual({ status: "pending" });
  });

  it("changes nothing for an answer naming another owner", async () => {
    const id = await seed(db);
    await service().request(OWNER, id);
    expect(await service().applyCallback(generated(id, "attempt-1", "x", "intruder"))).toBe("ignored");
    expect(await service().view(OWNER, id)).toEqual({ status: "pending" });
  });
});

describe("downloading", () => {
  const ready = async (overrides = {}) => {
    const id = await seed(db, overrides);
    await service().request(OWNER, id);
    await service().applyCallback(generated(id, `attempt-${attempts}`));
    return id;
  };

  it("names the file after the invoice number, with safe characters only", async () => {
    const id = await ready({ number: 'INV/1"\r\n' });
    expect((await service().download(OWNER, id))?.filename).toBe("invoice-INV_1___.pdf");
  });

  it("gives nothing for a missing, foreign, unrequested, pending or voided invoice", async () => {
    const id = await ready();
    const other = await seed(db, { number: "INV-2" });
    expect(await service().download("intruder", id)).toBeNull();
    expect(await service().download(OWNER, new ObjectId().toHexString())).toBeNull();
    expect(await service().download(OWNER, other)).toBeNull();
    await service().request(OWNER, other);
    expect(await service().download(OWNER, other)).toBeNull();
    await db.collection("invoices").updateOne({ _id: new ObjectId(id) }, { $set: { status: "void" } });
    expect(await service().download(OWNER, id)).toBeNull();
  });

  it("still downloads when the stored number is gone", async () => {
    const id = await ready();
    await db.collection("invoices").updateOne({ _id: new ObjectId(id) }, { $unset: { number: "" } });
    expect((await service().download(OWNER, id))?.filename).toBe("invoice-.pdf");
  });
});

describe("the default clock and attempt ids", () => {
  it("uses a random attempt id", async () => {
    const id = await seed(db);
    const defaults = createInvoicePdfService({
      invoices: createInvoiceStore(db),
      jobs: createPdfJobStore(db),
      publish,
      workerUrl: () => "w",
      callbackUrl: () => "c",
    });
    await defaults.request(OWNER, id);
    expect(sent().attemptId).toMatch(/^[0-9a-f-]{36}$/);
  });
});
