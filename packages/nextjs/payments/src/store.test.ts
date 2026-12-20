// @vitest-environment node
import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createPaymentsStore } from "./store";
import { startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
const at = new Date("2026-03-01T00:00:00Z");

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

const setting = (ownerId: string, methodRef = "pm1") => ({
  ownerId,
  customerId: "c1",
  customerRef: "cus1",
  methodRef,
  autopay: true,
  consent: { by: ownerId, at, text: "ok" },
  updatedAt: at,
});

const charge = (ownerId: string, chargeKey = "i1:2026-03") => ({
  ownerId,
  customerId: "c1",
  chargeKey,
  customerRef: "cus_1",
  methodRef: "pm_1",
  amountMinor: 500,
  currency: "USD",
  status: "pending" as const,
  createdAt: at,
});

describe("settings", () => {
  it("saves, replaces, switches off and scopes to the owner", async () => {
    const store = createPaymentsStore(client.db("s1"));
    await store.ensureIndexes();
    await store.saveSetting(setting("u1"));
    await store.saveSetting({ ...setting("u1", "pm2"), updatedAt: new Date("2026-04-01T00:00:00Z") });
    const found = await store.findSetting("u1", "c1");
    expect(found).toMatchObject({ methodRef: "pm2", autopay: true, createdAt: at });
    expect(await store.findSetting("u2", "c1")).toBeNull();
    expect(await store.setAutopay("u2", "c1", false, at)).toBe(false);
    expect(await store.setAutopay("u1", "c1", false, at)).toBe(true);
    expect((await store.findSetting("u1", "c1"))?.autopay).toBe(false);
  });
});

describe("charges", () => {
  it("lets exactly one concurrent caller claim a key", async () => {
    const store = createPaymentsStore(client.db("s2"));
    await store.ensureIndexes();
    const results = await Promise.all(Array.from({ length: 5 }, () => store.beginCharge(charge("u1"))));
    expect(results.filter((result) => result.claimed)).toHaveLength(1);
    const lost = results.find((result) => !result.claimed);
    expect(lost && !lost.claimed && lost.existing.chargeKey).toBe("i1:2026-03");
    expect((await store.beginCharge(charge("u2"))).claimed).toBe(true);
  });

  it("settles a pending charge once", async () => {
    const store = createPaymentsStore(client.db("s3"));
    await store.ensureIndexes();
    await store.beginCharge(charge("u1"));
    expect(await store.settleCharge("u1", "i1:2026-03", { status: "succeeded", chargeRef: "ch1" }, at)).toBe(true);
    expect(await store.settleCharge("u1", "i1:2026-03", { status: "failed", reason: "x" }, at)).toBe(false);
    const again = await store.beginCharge(charge("u1"));
    expect(!again.claimed && again.existing).toMatchObject({ status: "succeeded", chargeRef: "ch1" });
  });

  it("rethrows an insert error that is not a duplicate key", async () => {
    const failing = {
      collection: () => ({
        insertOne: async () => {
          throw new Error("disk full");
        },
      }),
    };
    const store = createPaymentsStore(failing as never);
    await expect(store.beginCharge(charge("u1"))).rejects.toThrow("disk full");
  });
});
