// @vitest-environment node
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createCustomerService } from "./service";
import { createCustomerStore } from "./store";
import { customerInput as input, startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;
let n = 0;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("customer_import_test");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

const row = (name: string, billingEmail: string) => ({ ...input, name, billingEmail });
const owner = () => `owner-${++n}`;

describe("customer service CSV import", () => {
  it("classifies valid, invalid, and duplicate rows and saves only the valid ones", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const ownerId = owner();
    await service.create(ownerId, row("Existing", "e@x.test"));
    const { rows } = await service.importCustomers(ownerId, [
      row("Fresh", "f@x.test"),
      row("", "bad"),
      row("EXISTING", "other@x.test"),
      row("Fresh Two", "F@X.TEST"),
    ]);
    expect(rows.map(({ row: n, status }) => [n, status])).toEqual([
      [2, "valid"],
      [3, "invalid"],
      [4, "duplicate"],
      [5, "duplicate"],
    ]);
    expect(rows[1].reasons).toEqual(["Name is required", "Enter a valid email address"]);
    expect(rows[2].reasons[0]).toContain('A customer named "Existing" already exists');
    expect(rows[3].reasons[0]).toContain("billing email f@x.test already exists");
    expect(await service.listSummaries(ownerId)).toHaveLength(2);
  });

  it("imports the valid rows and skips repeats inside the file", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const ownerId = owner();
    const result = await service.importCustomers(ownerId, [
      row("A", "a@x.test"),
      row("B", "b@x.test"),
      row("a", "c@x.test"),
      row("", ""),
    ]);
    expect(result.created).toBe(2);
    expect(result.rows.map((item) => item.status)).toEqual(["valid", "valid", "duplicate", "invalid"]);
    expect((await service.listSummaries(ownerId)).map((c) => c.name).sort()).toEqual(["A", "B"]);
  });

  it("creates nothing when the same file is imported again", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const ownerId = owner();
    const rows = [row("A", "a@x.test"), row("B", "b@x.test")];
    expect((await service.importCustomers(ownerId, rows)).created).toBe(2);
    const retry = await service.importCustomers(ownerId, rows);
    expect(retry.created).toBe(0);
    expect(retry.rows.map((item) => item.status)).toEqual(["duplicate", "duplicate"]);
    expect(await service.listSummaries(ownerId)).toHaveLength(2);
  });

  it("only compares against the owner's own customers", async () => {
    const service = createCustomerService(createCustomerStore(db));
    await service.create(owner(), row("Shared", "s@x.test"));
    const result = await service.importCustomers(owner(), [row("Shared", "s@x.test")]);
    expect(result.created).toBe(1);
  });

  it("stores the imported customers with the manual entry shape", async () => {
    const at = new Date("2026-02-03T04:05:06Z");
    const service = createCustomerService(createCustomerStore(db), () => at);
    const ownerId = owner();
    await service.importCustomers(ownerId, [row("Shaped", "sh@x.test")]);
    expect(await db.collection("customers").findOne({ ownerId })).toMatchObject({
      name: "Shaped",
      ownerId,
      createdAt: at,
      updatedAt: at,
      defaultPaymentTerms: 14,
    });
  });
});
