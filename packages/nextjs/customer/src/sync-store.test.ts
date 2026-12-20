// @vitest-environment node
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createSyncStore, type ConnectionDoc, type RunDoc } from "./sync-store";
import { startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;
const store = () => createSyncStore(db);
const later = (ms: number) => new Date(Date.now() + ms);

const connection = (over: Partial<ConnectionDoc> = {}): ConnectionDoc => ({
  ownerId: "u1",
  provider: "xero",
  tokens: "sealed",
  accountId: "t",
  mapping: { name: "name" },
  connectedAt: new Date(),
  ...over,
});

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("sync_store_test");
  await store().ensureIndexes();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

describe("connections", () => {
  it("keeps the saved mapping when the user reconnects, and scopes by owner and provider", async () => {
    await store().saveConnection(connection());
    await store().setMapping("u1", "xero", { name: "other" });
    await store().saveConnection(connection({ tokens: "sealed-2" }));
    expect(await store().findConnection("u1", "xero")).toMatchObject({ tokens: "sealed-2", mapping: { name: "other" } });
    expect(await store().findConnection("u2", "xero")).toBeNull();
    expect(await store().findConnection("u1", "hubspot")).toBeNull();
  });

  it("updates tokens and deletes only the named connection", async () => {
    await store().saveConnection(connection({ ownerId: "u3" }));
    await store().saveConnection(connection({ ownerId: "u4" }));
    await store().setTokens("u3", "xero", "new");
    expect((await store().findConnection("u3", "xero"))?.tokens).toBe("new");
    await store().deleteConnection("u3", "xero");
    expect(await store().findConnection("u3", "xero")).toBeNull();
    expect(await store().findConnection("u4", "xero")).not.toBeNull();
  });
});

describe("oauth state", () => {
  it("is consumed once, only by its owner and provider, and not after it expires", async () => {
    await store().createState("s1", "u1", "xero", later(60_000));
    expect(await store().consumeState("s1", "u2", "xero", new Date())).toBe(false);
    expect(await store().consumeState("s1", "u1", "hubspot", new Date())).toBe(false);
    expect(await store().consumeState("s1", "u1", "xero", new Date())).toBe(true);
    expect(await store().consumeState("s1", "u1", "xero", new Date())).toBe(false);
    await store().createState("s2", "u1", "xero", later(-1000));
    expect(await store().consumeState("s2", "u1", "xero", new Date())).toBe(false);
  });
});

describe("links", () => {
  it("are unique per owner, provider and external id", async () => {
    const link = { ownerId: "u1", provider: "xero" as const, externalId: "e1", customerId: "c1", values: { name: "A" }, syncedAt: new Date() };
    await store().saveLink(link);
    await store().saveLink({ ...link, values: { name: "B" } });
    await store().saveLink({ ...link, ownerId: "u2" });
    expect(await store().listLinks("u1", "xero")).toMatchObject([{ externalId: "e1", values: { name: "B" } }]);
    expect(await db.collection("customer_sync_links").countDocuments({ externalId: "e1" })).toBe(2);
    await expect(db.collection("customer_sync_links").insertOne({ ...link })).rejects.toMatchObject({ code: 11000 });
  });
});

describe("lease", () => {
  it("is held by one caller, released by its token, and taken over once expired", async () => {
    expect(await store().acquire("u1", "xero", "a", later(60_000), new Date())).toBe(true);
    expect(await store().acquire("u1", "xero", "b", later(60_000), new Date())).toBe(false);
    await store().release("u1", "xero", "b");
    expect(await store().acquire("u1", "xero", "b", later(60_000), new Date())).toBe(false);
    await store().release("u1", "xero", "a");
    expect(await store().acquire("u1", "xero", "b", later(-5000), new Date())).toBe(true);
    expect(await store().acquire("u1", "xero", "c", later(60_000), new Date())).toBe(true);
  });

  it("rethrows an unexpected database error", async () => {
    const broken = { collection: () => ({ insertOne: async () => Promise.reject(new Error("down")) }) } as unknown as Db;
    await expect(createSyncStore(broken).acquire("u1", "xero", "a", new Date(), new Date())).rejects.toThrow("down");
  });
});

describe("runs", () => {
  it("returns the latest run of one owner and provider", async () => {
    const run = (startedAt: Date, status: RunDoc["status"]): RunDoc => ({
      ownerId: "u9",
      provider: "xero",
      startedAt,
      finishedAt: startedAt,
      status,
      counts: { created: 0, updated: 0, linked: 0, unchanged: 0, conflicts: 0, failed: 0 },
      conflicts: [],
      errors: [],
    });
    expect(await store().latestRun("u9", "xero")).toBeNull();
    await store().saveRun(run(new Date(1000), "failed"));
    await store().saveRun(run(new Date(2000), "succeeded"));
    expect((await store().latestRun("u9", "xero"))?.status).toBe("succeeded");
    expect(await store().latestRun("u9", "hubspot")).toBeNull();
  });
});
