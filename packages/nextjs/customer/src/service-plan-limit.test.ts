// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { DEFAULT_PLAN, PLANS, type Plans } from "./plan";
import { createCustomerService, type CustomerService } from "./service";
import { createCustomerStore } from "./store";
import { customerInput as input, startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;
let n = 0;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("customer_plan_limit_test");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

const plans: Plans = {
  tiny: { label: "Tiny", activeCustomerLimit: 2 },
  small: { label: "Small", activeCustomerLimit: 3 },
  open: { label: "Open", activeCustomerLimit: null },
  [DEFAULT_PLAN]: { label: "Starter", activeCustomerLimit: 1 },
};

const person = (name: string) => ({ ...input, name, billingEmail: `${name.toLowerCase()}@x.test` });

async function workspace(plan?: string, config: Plans = plans) {
  const ownerId = `owner-${++n}`;
  const store = createCustomerStore(db);
  if (plan) {
    await store.setPlan(ownerId, plan);
  }
  const service: CustomerService = createCustomerService(store, () => new Date("2026-03-04T00:00:00Z"), config);
  const add = async (name: string) => {
    const result = await service.create(ownerId, person(name));
    if (!result.ok) {
      throw new Error(`create ${name} failed`);
    }
    return result.id;
  };
  /** A write that skips the service's limit check, as a concurrent request would. */
  const sneak = (name: string) =>
    db.collection("customers").insertOne({
      ...person(name),
      billingAddress: { line1: "1 Main St", line2: "", city: "", region: "", postalCode: "", country: "SG" },
      ownerId,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  return { ownerId, service, store, add, sneak };
}

describe("active customer limit on create", () => {
  it("creates below the limit and rejects at it with a typed result that stores nothing", async () => {
    const { ownerId, service, add } = await workspace("tiny");
    await add("One");
    await add("Two");
    const refused = await service.create(ownerId, person("Three"));
    expect(refused).toEqual({
      ok: false,
      limitReached: { plan: "tiny", planLabel: "Tiny", limit: 2 },
    });
    expect(await service.listSummaries(ownerId)).toHaveLength(2);
  });

  it("does not count archived customers toward the limit", async () => {
    const { ownerId, service, add } = await workspace("tiny");
    const first = await add("One");
    await add("Two");
    expect((await service.create(ownerId, person("Three"))).ok).toBe(false);
    await service.archive(ownerId, first);
    expect((await service.create(ownerId, person("Three"))).ok).toBe(true);
  });

  it("limits each workspace by its own plan", async () => {
    const tiny = await workspace("tiny");
    const small = await workspace("small");
    for (const name of ["A", "B"]) {
      await tiny.add(name);
      await small.add(name);
    }
    expect((await tiny.service.create(tiny.ownerId, person("C"))).ok).toBe(false);
    expect((await small.service.create(small.ownerId, person("C"))).ok).toBe(true);
    expect((await small.service.create(small.ownerId, person("D"))).ok).toBe(false);
  });

  it("never blocks an unlimited plan", async () => {
    const { ownerId, service, add } = await workspace("open");
    for (const name of ["A", "B", "C", "D", "E"]) {
      await add(name);
    }
    expect((await service.create(ownerId, person("F"))).ok).toBe(true);
  });

  it("uses the default plan when none is stored or the stored one is unknown", async () => {
    for (const plan of [undefined, "retired-plan", "constructor", "toString", "__proto__"]) {
      const { ownerId, service, add } = await workspace(plan);
      await add("One");
      expect(await service.create(ownerId, person("Two"))).toMatchObject({
        ok: false,
        limitReached: { plan: DEFAULT_PLAN, planLabel: "Starter", limit: 1 },
      });
    }
  });

  it("ships a default plan and limits in the shared configuration", async () => {
    expect(PLANS[DEFAULT_PLAN].activeCustomerLimit).toBe(25);
    expect(PLANS.pro.activeCustomerLimit).toBe(250);
    expect(PLANS.unlimited.activeCustomerLimit).toBeNull();
    const { ownerId, service } = await workspace(undefined, PLANS);
    expect((await service.create(ownerId, person("Fresh"))).ok).toBe(true);
  });

  it("checks the limit even when a duplicate warning was confirmed", async () => {
    const { ownerId, service, add } = await workspace("tiny");
    await add("One");
    await add("Two");
    expect((await service.create(ownerId, person("One"), true)).ok).toBe(false);
  });

  it("lets exactly the remaining capacity through when creates race at the limit", async () => {
    const { ownerId, service, add } = await workspace("small");
    await add("Existing");
    const results = await Promise.all(["A", "B", "C", "D", "E", "F"].map((n) => service.create(ownerId, person(n))));
    expect(results.filter((r) => r.ok)).toHaveLength(2);
    expect(results.filter((r) => !r.ok && "limitReached" in r)).toHaveLength(4);
    expect(await service.listSummaries(ownerId)).toHaveLength(3);
  });

  it("commits nothing over the limit when the insert fails, and frees the workspace", async () => {
    const { ownerId, service, store, add } = await workspace("tiny");
    await add("One");
    const failing = createCustomerService(
      {
        ...store,
        withWorkspaceLock: store.withWorkspaceLock,
        insert: async () => {
          throw new Error("insert failed");
        },
      },
      undefined,
      plans,
    );
    await expect(failing.create(ownerId, person("Two"))).rejects.toThrow("insert failed");
    expect(await service.listSummaries(ownerId)).toHaveLength(1);
    expect((await service.create(ownerId, person("Two"))).ok).toBe(true);
    expect((await service.create(ownerId, person("Three"))).ok).toBe(false);
  });
});

describe("active customer limit on unarchive", () => {
  async function full() {
    const ws = await workspace("tiny");
    const archived = await ws.add("Retired");
    await ws.service.archive(ws.ownerId, archived);
    await ws.add("One");
    await ws.add("Two");
    return { ...ws, archived };
  }

  it("rejects at the limit and leaves the customer archived", async () => {
    const { ownerId, service, archived } = await full();
    expect(await service.unarchive(ownerId, archived)).toEqual({
      ok: false,
      limitReached: { plan: "tiny", planLabel: "Tiny", limit: 2 },
    });
    expect(await service.getDetail(ownerId, archived)).toMatchObject({ archived: true });
  });

  it("succeeds below the limit", async () => {
    const { ownerId, service, archived } = await full();
    const [one] = (await service.listSummaries(ownerId)).filter((c) => c.name === "One");
    await service.archive(ownerId, one.id);
    expect(await service.unarchive(ownerId, archived)).toEqual({ ok: true });
    expect(await service.getDetail(ownerId, archived)).toMatchObject({ archived: false });
  });

  it("succeeds on an unlimited plan", async () => {
    const { ownerId, service, add } = await workspace("open");
    const id = await add("A");
    await add("B");
    await add("C");
    await service.archive(ownerId, id);
    expect(await service.unarchive(ownerId, id)).toEqual({ ok: true });
  });

  it("treats an already active customer as success without counting it", async () => {
    const { ownerId, service, add } = await workspace("tiny");
    const id = await add("One");
    await add("Two");
    expect(await service.unarchive(ownerId, id)).toEqual({ ok: true });
  });

  it("reports not found for a missing, malformed or foreign customer", async () => {
    const { ownerId, service } = await workspace("tiny");
    const other = await workspace("tiny");
    const foreign = await other.add("Theirs");
    for (const id of [new ObjectId().toHexString(), "nope", foreign]) {
      expect(await service.unarchive(ownerId, id)).toEqual({ ok: false, notFound: true });
    }
  });

  it("lets exactly the remaining capacity through when unarchives race at the limit", async () => {
    const ws = await workspace("tiny");
    const ids: string[] = [];
    for (const name of ["A", "B", "C"]) {
      const id = await ws.add(name);
      await ws.service.archive(ws.ownerId, id);
      ids.push(id);
    }
    await ws.add("Active");
    const results = await Promise.all(ids.map((id) => ws.service.unarchive(ws.ownerId, id)));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && "limitReached" in r)).toHaveLength(2);
    expect((await ws.service.listSummaries(ws.ownerId)).filter((c) => !c.archived)).toHaveLength(2);
  });

  it("does not touch a concurrent edit's updatedAt when it refuses", async () => {
    const { ownerId, service, store, archived } = await full();
    const before = await store.findOwned(archived, ownerId);
    expect(await service.unarchive(ownerId, archived)).toMatchObject({ ok: false, limitReached: {} });
    expect((await store.findOwned(archived, ownerId))?.updatedAt).toEqual(before?.updatedAt);
  });
});

describe("customers stay accessible over the limit", () => {
  it("lists, views, edits and archives when a downgrade leaves the workspace over its limit", async () => {
    const { ownerId, service, store, add } = await workspace("open");
    const id = await add("A");
    await add("B");
    await add("C");
    await store.setPlan(ownerId, "tiny");

    expect(await service.listSummaries(ownerId)).toHaveLength(3);
    expect(await service.list(ownerId)).toHaveLength(3);
    expect(await service.get(ownerId, id)).toMatchObject({ name: "A" });
    expect(await service.getDetail(ownerId, id)).toMatchObject({ archived: false });
    expect(await service.update(ownerId, id, { ...person("A"), name: "A2" })).toEqual({ ok: true });
    expect(await service.archive(ownerId, id)).toBe(true);
    expect((await service.create(ownerId, person("D"))).ok).toBe(false);
  });
});

describe("active customer limit on CSV import", () => {
  const rows = (...names: string[]) => names.map(person);

  it("imports up to the remaining capacity and reports the rest over the limit", async () => {
    const { ownerId, service, add } = await workspace("small");
    await add("Existing");
    const result = await service.importCustomers(ownerId, [...rows("A", "B", "C"), { ...input, name: "" }]);
    expect(result.created).toBe(2);
    expect(result.rows.map((r) => r.status)).toEqual(["valid", "valid", "limit", "invalid"]);
    expect(result.rows[2].reasons[0]).toContain("limit");
    expect(await service.listSummaries(ownerId)).toHaveLength(3);
  });

  it("previews the same limit", async () => {
    const { ownerId, service, add } = await workspace("tiny");
    await add("Existing");
    const preview = await service.previewImport(ownerId, rows("A", "B"));
    expect(preview.map((r) => r.status)).toEqual(["valid", "limit"]);
    expect(await service.listSummaries(ownerId)).toHaveLength(1);
  });

  it("imports nothing when the workspace is already full", async () => {
    const { ownerId, service, add } = await workspace("tiny");
    await add("One");
    await add("Two");
    expect(await service.importCustomers(ownerId, rows("A"))).toMatchObject({ created: 0, rows: [{ status: "limit" }] });
  });

  it("imports everything on an unlimited plan", async () => {
    const { ownerId, service } = await workspace("open");
    expect((await service.importCustomers(ownerId, rows("A", "B", "C", "D"))).created).toBe(4);
  });

  it("keeps the workspace within the limit when imports and creates race", async () => {
    const { ownerId, service } = await workspace("small");
    const results = await Promise.all([
      service.importCustomers(ownerId, rows("A", "B")),
      service.importCustomers(ownerId, rows("C", "D")),
      service.create(ownerId, person("E")),
    ]);
    const created = (results[0] as { created: number }).created + (results[1] as { created: number }).created;
    expect(created + (results[2].ok ? 1 : 0)).toBe(3);
    expect(await service.listSummaries(ownerId)).toHaveLength(3);
  });

  it("leaves nothing over the limit when the insert fails partway", async () => {
    const { ownerId, service, store } = await workspace("small");
    const failing = createCustomerService(
      {
        ...store,
        insertMany: async (docs) => {
          await store.insertMany(docs.slice(0, 1));
          throw new Error("insert failed");
        },
      },
      undefined,
      plans,
    );
    await expect(failing.importCustomers(ownerId, rows("A", "B", "C"))).rejects.toThrow("insert failed");
    expect(await service.listSummaries(ownerId)).toHaveLength(1);
    expect((await service.importCustomers(ownerId, rows("B", "C", "D"))).created).toBe(2);
  });
});

describe("workspace lock", () => {
  const lockOptions = { leaseMs: 60, waitMs: 40, retryMs: 5 };
  const locks = () => db.collection<{ _id: string }>("customer_workspace_locks");

  it("serializes sections for one workspace and runs other workspaces freely", async () => {
    const store = createCustomerStore(db, lockOptions);
    const order: string[] = [];
    const section = (label: string) => async () => {
      order.push(`${label}:start`);
      await new Promise((resolve) => setTimeout(resolve, 10));
      order.push(`${label}:end`);
    };
    await Promise.all([
      store.withWorkspaceLock("lock-a", section("1")),
      store.withWorkspaceLock("lock-a", section("2")),
      store.withWorkspaceLock("lock-b", section("3")),
    ]);
    expect(order.indexOf("1:end")).toBeLessThan(order.indexOf("2:start"));
    expect(await locks().countDocuments({ _id: { $in: ["lock-a", "lock-b"] } })).toBe(0);
  });

  it("releases the lock and returns the value when the section throws or finishes", async () => {
    const store = createCustomerStore(db, lockOptions);
    await expect(store.withWorkspaceLock("lock-c", async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    expect(await store.withWorkspaceLock("lock-c", async () => 7)).toBe(7);
  });

  it("gives up with an error when a live lock is never released", async () => {
    const store = createCustomerStore(db, { leaseMs: 5_000, waitMs: 30, retryMs: 5 });
    await locks().insertOne({ _id: "lock-d", token: "other", until: new Date(Date.now() + 5_000) } as never);
    await expect(store.withWorkspaceLock("lock-d", async () => 1)).rejects.toThrow("Timed out");
    await locks().deleteOne({ _id: "lock-d" });
  });

  it("takes over a lock whose lease expired", async () => {
    const store = createCustomerStore(db, lockOptions);
    await locks().insertOne({ _id: "lock-e", token: "dead", until: new Date(Date.now() - 1) } as never);
    expect(await store.withWorkspaceLock("lock-e", async () => "ok")).toBe("ok");
  });

  it("rethrows an acquire failure that is not a held lock", async () => {
    const broken = {
      collection: () => ({ insertOne: async () => Promise.reject(new Error("db down")) }),
    } as unknown as Db;
    await expect(createCustomerStore(broken).withWorkspaceLock("x", async () => 1)).rejects.toThrow("db down");
  });
});
