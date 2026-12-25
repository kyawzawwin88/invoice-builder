// @vitest-environment node
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoicePdfService } from "./pdf-service";
import { createPdfJobStore } from "./pdf-store";
import { OWNER, seed } from "./pdf-test-support";
import { createInvoiceStore } from "./store";
import { startMongo } from "./test-support";

const cookie = vi.hoisted(() => ({ language: "en" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: cookie.language }) }) }));

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("pdf-language");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

/** The published request and the email of one invoice, for a user who chose `language`. */
async function outputs(invoiceId: string, language: string) {
  cookie.language = language;
  await db.collection("invoicePdfJobs").deleteMany({});
  const publish = vi.fn<(destination: string, body: string) => Promise<void>>();
  const jobs = createPdfJobStore(db);
  const service = createInvoicePdfService({
    invoices: createInvoiceStore(db),
    jobs,
    publish,
    workerUrl: () => "https://worker.test",
    callbackUrl: () => "https://app.test",
    now: () => new Date("2026-03-02T00:00:00Z"),
    newAttemptId: () => "attempt-1",
  });
  const unready = await service.issuedEmail(OWNER, invoiceId);
  await service.request(OWNER, invoiceId);
  await jobs.complete(OWNER, invoiceId, "attempt-1", Buffer.from("%PDF"), new Date("2026-03-02T00:00:00Z"));
  return { unready, body: publish.mock.calls[0]![1], email: await service.issuedEmail(OWNER, invoiceId) };
}

describe("PDF request and issued email", () => {
  it("are the same bytes, in English, whatever language the user chose", async () => {
    const id = await seed(db);
    const english = await outputs(id, "en");
    expect(await outputs(id, "my")).toEqual(english);
    expect(english.unready).toEqual({ ok: false, error: "Generate the PDF first, then send the invoice." });
    expect(english.body).toContain('"customerName":"Acme"');
    expect(english.email).toMatchObject({ ok: true, filename: "invoice-INV-1.pdf" });
  });
});
