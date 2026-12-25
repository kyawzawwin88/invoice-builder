// @vitest-environment node
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createRecordingNotifier } from "@invoice-builder/nextjs-notification";
import { createStatementService } from "./service";
import { createStatementStore } from "./store";
import { startMongo, subject } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;
const notifier = createRecordingNotifier();

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("statement_earlier_test");
});
afterAll(async () => {
  await client.close();
  await server.stop();
});

/** As stored before balances were separated by currency. */
async function earlierStatement() {
  const store = createStatementStore(db);
  const id = await store.insert({ ownerId: "u1", customerId: "c1", customerName: "Acme", balances: [], invoices: [] }, new Date());
  await store.completeGeneration(id, "u1", Buffer.from("%PDF-1"), new Date());
  await db.collection("statements").updateOne(
    {},
    {
      $unset: { balances: "" },
      $set: { currency: "USD", balance: 150, invoices: [{ id: "i1", createdAt: "2026-01-05", status: "overdue", amount: 150 }] },
    },
  );
  return createStatementService({
    store,
    loadSubject: async () => subject(),
    publish: async () => undefined,
    workerUrl: () => "w",
    callbackUrl: () => "c",
    notifier: () => notifier,
  });
}

describe("a statement from before balances were separated by currency", () => {
  it("is shown, downloaded and emailed with the values it was generated with", async () => {
    const service = await earlierStatement();
    expect((await service.panel("u1", "c1")).statement).toMatchObject({
      balances: [{ currency: "USD", amount: 15000 }],
      invoices: [{ id: "i1", currency: "USD", amount: 15000 }],
      hasPdf: true,
    });
    expect((await service.pdf("u1", "c1"))?.toString()).toBe("%PDF-1");
    expect(await service.send("u1", "c1")).toEqual({ ok: true });
    expect(notifier.sent[0]?.text).toContain("The total balance is USD 150.00.");
  });
});
