// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoicePdfService, pdfFilename } from "./pdf-service";
import { createPdfJobStore } from "./pdf-store";
import { OWNER, seed } from "./pdf-test-support";
import { createInvoiceStore, type InvoiceDoc } from "./store";
import { startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

const service = () =>
  createInvoicePdfService({
    invoices: createInvoiceStore(db),
    jobs: createPdfJobStore(db),
    publish: async () => {},
    workerUrl: () => "https://worker.test/invoices/pdf",
    callbackUrl: () => "https://app.test/api/webhooks/invoice-pdf",
    newAttemptId: () => "attempt-1",
  });

const NOT_READY = { ok: false, error: "Generate the PDF first, then send the invoice." };

async function withPdf(overrides: Partial<InvoiceDoc> = {}) {
  const id = await seed(db);
  await service().request(OWNER, id);
  await service().applyCallback({
    event: "invoice.pdf.generated",
    invoiceId: id,
    ownerId: OWNER,
    attemptId: "attempt-1",
    pdfBase64: Buffer.from("%PDF-1 stored").toString("base64"),
  });
  await db.collection("invoices").updateOne({ _id: new ObjectId(id) }, { $set: overrides });
  return id;
}

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("pdf-email");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

beforeEach(async () => {
  await db.dropDatabase();
  await createPdfJobStore(db).ensureIndexes();
});

describe("issuedEmail", () => {
  it.each(["issued", "due-soon", "overdue", "paid"] as const)("gives the stored PDF and issued values of a %s invoice", async (status) => {
    const id = await withPdf({ status });
    const email = await service().issuedEmail(OWNER, id);
    expect(email).toMatchObject({
      ok: true,
      customerId: "c1",
      filename: "invoice-INV-1.pdf",
      invoice: { number: "INV-1", customerName: "Acme", currency: "USD", dueDate: "2026-03-31T00:00:00.000Z", totals: { total: 1000 } },
    });
    expect(email?.ok && email.pdf.toString()).toBe("%PDF-1 stored");
    expect((await service().download(OWNER, id))?.filename).toBe(pdfFilename("INV-1"));
  });

  it.each([
    ["draft", "Issue the invoice before emailing it."],
    ["void", "A void invoice cannot be emailed."],
  ] as const)("refuses a %s invoice even with a ready PDF", async (status, error) => {
    const id = await withPdf({ status });
    expect(await service().issuedEmail(OWNER, id)).toEqual({ ok: false, error });
  });

  it("refuses an invoice issued without its stored details", async () => {
    const id = await seed(db, { snapshot: undefined });
    expect(await service().issuedEmail(OWNER, id)).toEqual({
      ok: false,
      error: "This invoice was issued without the stored details a PDF needs.",
    });
  });

  it("asks for the PDF first when it was never generated, is pending or has failed", async () => {
    const id = await seed(db);
    expect(await service().issuedEmail(OWNER, id)).toEqual(NOT_READY);
    await service().request(OWNER, id);
    expect(await service().issuedEmail(OWNER, id)).toEqual(NOT_READY);
    await service().applyCallback({ event: "invoice.pdf.failed", invoiceId: id, ownerId: OWNER, attemptId: "attempt-1", reason: "It broke." });
    expect(await service().issuedEmail(OWNER, id)).toEqual(NOT_READY);
  });

  it("answers another owner's invoice like a missing one", async () => {
    const id = await withPdf();
    expect(await service().issuedEmail("intruder", id)).toBeNull();
    expect(await service().issuedEmail(OWNER, new ObjectId().toHexString())).toBeNull();
    expect(await service().issuedEmail(OWNER, "not-an-id")).toBeNull();
  });
});
