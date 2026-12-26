// @vitest-environment node
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoicePdfService } from "./pdf-service";
import { createPdfJobStore } from "./pdf-store";
import { issuedDoc, OWNER, seed } from "./pdf-test-support";
import { createInvoiceStore } from "./store";
import { startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("pdf_settlement");
  await createPdfJobStore(db).ensureIndexes();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

/** The invoice part of the request published for one stored document. */
async function requested(doc: Parameters<typeof seed>[1]) {
  const publish = vi.fn<(destination: string, body: string) => Promise<void>>().mockResolvedValue(undefined);
  const pdf = createInvoicePdfService({
    invoices: createInvoiceStore(db),
    jobs: createPdfJobStore(db),
    publish,
    workerUrl: () => "https://worker.test/invoices/pdf",
    callbackUrl: () => "https://app.test/api/webhooks/invoice-pdf",
  });
  expect(await pdf.request(OWNER, await seed(db, doc))).toEqual({ ok: true });
  return JSON.parse(publish.mock.calls[0][1]).invoice;
}

it("publishes the same PDF request for a snapshot with a settlement", async () => {
  const settlement = { currency: "SGD", rate: "1.34", rateDate: "2026-03-01" };
  const totals = { subtotal: "1340", tax: "0", total: "1340" };
  const plain = await requested({});
  const settled = await requested({ number: "INV-1", settlement, snapshot: { ...issuedDoc().snapshot!, settlement: { ...settlement, totals } } });
  expect(settled).toEqual(plain);
});
