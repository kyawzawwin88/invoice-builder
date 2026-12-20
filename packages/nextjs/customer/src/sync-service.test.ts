// @vitest-environment node
import { randomBytes } from "node:crypto";
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createCustomerService } from "./service";
import type { CustomerService } from "./service-types";
import { createCustomerStore } from "./store";
import { open } from "./sync-crypto";
import type { ExternalRecord, Mapping } from "./sync-mapping";
import { createFakeAdapter, ProviderError, type ProviderAdapter, type ProviderId } from "./sync-providers";
import { createSyncService, type SyncService } from "./sync-service";
import { createSyncStore, type SyncStore } from "./sync-store";
import { customerInput, startMongo } from "./test-support";
import { PLANS } from "./plan";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;
let customers: CustomerService;
let store: SyncStore;
const key = randomBytes(32);
let clock = Date.now();
const now = () => new Date(clock);
let counter = 0;
const newOwner = () => `owner-${++counter}`;

const rec = (id: string, fields: Record<string, string>): ExternalRecord => ({ id, fields });
const BASE = { line1: "1 Main St", country: "Singapore" };
const acme = (over: Record<string, string> = {}) =>
  rec("x1", { ...BASE, name: "Acme", email: "billing@acme.test", city: "Town", currency: "SGD", terms: "30", ...over });
const MAPPING: Mapping = {
  name: "name",
  billingEmail: "email",
  line1: "line1",
  country: "country",
  city: "city",
  defaultCurrency: "currency",
  defaultPaymentTerms: "terms",
};

interface Harness {
  service: SyncService;
  records: ExternalRecord[];
  adapter: ProviderAdapter;
  owner: string;
  provider: ProviderId;
}

function harness(over: Partial<ProviderAdapter> = {}, deps: { key?: Buffer | null; customers?: CustomerService } = {}): Harness {
  const records: ExternalRecord[] = [];
  const provider: ProviderId = "xero";
  const base = createFakeAdapter(provider);
  const adapter: ProviderAdapter = {
    ...base,
    fields: { name: "Name", email: "Email", line1: "Line 1", country: "Country", city: "City", currency: "Currency", terms: "Terms" },
    defaultMapping: MAPPING,
    fetchCustomers: async () => ({ records: [...records], errors: [] }),
    ...over,
  };
  const others = { quickbooks: createFakeAdapter("quickbooks"), hubspot: createFakeAdapter("hubspot") };
  const service = createSyncService({
    adapters: { xero: adapter, ...others },
    key: deps.key === undefined ? key : deps.key,
    customers: deps.customers ?? customers,
    customerStore: createCustomerStore(db),
    store,
    now,
  });
  return { service, records, adapter, owner: newOwner(), provider };
}

async function connect(h: Harness) {
  const begun = await h.service.beginConnect(h.owner, h.provider, "https://app/cb");
  if (!begun.ok) {
    throw new Error(begun.problem);
  }
  const state = new URL(begun.url).searchParams.get("state") as string;
  return h.service.completeConnect(h.owner, h.provider, { code: "fake", state }, "https://app/cb");
}

async function synced(h: Harness) {
  const result = await h.service.sync(h.owner, h.provider);
  if (!result.ok) {
    throw new Error(result.problem);
  }
  return result.run;
}

const listed = (h: Harness) => customers.listSummaries(h.owner);
const cityOf = async (h: Harness) => ((await customers.get(h.owner, (await listed(h))[0].id)) as { city: string }).city;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("sync_service_test");
  customers = createCustomerService(createCustomerStore(db));
  store = createSyncStore(db);
  await store.ensureIndexes();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

describe("connect and disconnect", () => {
  it("connects, stores the tokens sealed and never exposes them", async () => {
    const h = harness();
    expect(await connect(h)).toEqual({ ok: true });
    const stored = await store.findConnection(h.owner, "xero");
    expect(stored?.tokens).not.toContain("fake-access");
    expect(JSON.parse(open(stored?.tokens as string, key))).toMatchObject({ accessToken: "fake-access" });
    const [xero] = await h.service.overview(h.owner);
    expect(xero).toMatchObject({ id: "xero", label: "Xero", configured: true, connected: true, mapping: MAPPING, run: null });
    expect(JSON.stringify(xero)).not.toContain("fake-access");
    expect(xero).not.toHaveProperty("tokens");
  });

  it("shows other providers as not connected, with their default mapping", async () => {
    const h = harness();
    const views = await h.service.overview(h.owner);
    expect(views.map((view) => [view.id, view.connected])).toEqual([["xero", false], ["quickbooks", false], ["hubspot", false]]);
    expect(views[1].mapping).toEqual(createFakeAdapter("quickbooks").defaultMapping);
  });

  it("explains a provider that is not configured, also when the token key is missing", async () => {
    const unset = harness({ configured: false });
    expect(await unset.service.beginConnect(unset.owner, "xero", "u")).toEqual({ ok: false, problem: "not-configured" });
    expect((await unset.service.overview(unset.owner))[0].configured).toBe(false);
    expect(await unset.service.completeConnect(unset.owner, "xero", {}, "u")).toEqual({ ok: false, problem: "not-configured" });
    const nokey = harness({}, { key: null });
    expect(await nokey.service.beginConnect(nokey.owner, "xero", "u")).toEqual({ ok: false, problem: "not-configured" });
    expect((await nokey.service.overview(nokey.owner))[0].configured).toBe(false);
  });

  it("rejects a missing, reused, expired or foreign state", async () => {
    const h = harness();
    const begun = await h.service.beginConnect(h.owner, "xero", "https://app/cb");
    const state = new URL((begun as { url: string }).url).searchParams.get("state") as string;
    const invalid = { ok: false, problem: "invalid-state" };
    expect(await h.service.completeConnect(h.owner, "xero", { code: "c" }, "u")).toEqual(invalid);
    expect(await h.service.completeConnect("someone-else", "xero", { code: "c", state }, "u")).toEqual(invalid);
    expect(await h.service.completeConnect(h.owner, "xero", { code: "c", state }, "u")).toEqual({ ok: true });
    expect(await h.service.completeConnect(h.owner, "xero", { code: "c", state }, "u")).toEqual(invalid);
    const stale = await h.service.beginConnect(h.owner, "xero", "https://app/cb");
    clock += 11 * 60_000;
    const old = new URL((stale as { url: string }).url).searchParams.get("state") as string;
    expect(await h.service.completeConnect(h.owner, "xero", { code: "c", state: old }, "u")).toEqual(invalid);
    expect(await store.findConnection("someone-else", "xero")).toBeNull();
  });

  it("saves nothing when the user denies access or the provider fails", async () => {
    const h = harness({ exchange: async () => Promise.reject(new Error("boom token=SECRET")) });
    const state = async () =>
      new URL(((await h.service.beginConnect(h.owner, "xero", "https://app/cb")) as { url: string }).url).searchParams.get("state") as string;
    expect(await h.service.completeConnect(h.owner, "xero", { error: "access_denied", state: await state() }, "u")).toEqual({
      ok: false,
      problem: "denied",
    });
    expect(await h.service.completeConnect(h.owner, "xero", { state: await state() }, "u")).toEqual({ ok: false, problem: "denied" });
    expect(await h.service.completeConnect(h.owner, "xero", { code: "c", state: await state() }, "u")).toEqual({
      ok: false,
      problem: "connect-failed",
    });
    expect(await store.findConnection(h.owner, "xero")).toBeNull();
  });

  it("disconnect deletes the connection but keeps the customers", async () => {
    const h = harness();
    await connect(h);
    h.records.push(acme());
    await synced(h);
    await h.service.disconnect(h.owner, "xero");
    expect(await store.findConnection(h.owner, "xero")).toBeNull();
    expect(await listed(h)).toHaveLength(1);
    expect(await h.service.sync(h.owner, "xero")).toEqual({ ok: false, problem: "not-connected" });
  });
});

describe("mapping", () => {
  it("saves a complete mapping for a connected provider, and uses it on the next sync", async () => {
    const h = harness();
    await connect(h);
    expect(await h.service.saveMapping(h.owner, "xero", { ...MAPPING, name: "city" })).toEqual({ ok: true });
    expect((await h.service.overview(h.owner))[0].mapping).toEqual({ ...MAPPING, name: "city" });
    h.records.push(acme());
    await synced(h);
    expect((await listed(h))[0].name).toBe("Town");
  });

  it("refuses a mapping without name or billing email, or without a connection", async () => {
    const h = harness();
    expect(await h.service.saveMapping(h.owner, "xero", { name: "name" })).toEqual({ ok: false, problem: "mapping-incomplete" });
    expect(await h.service.saveMapping(h.owner, "xero", { name: "name", billingEmail: "email" })).toEqual({
      ok: false,
      problem: "not-connected",
    });
  });
});

describe("sync: idempotency", () => {
  it("creates customers once and changes nothing on a repeat", async () => {
    const h = harness();
    await connect(h);
    h.records.push(acme(), rec("x2", { ...BASE, name: "Birch", email: "b@birch.test" }));
    expect((await synced(h)).counts).toMatchObject({ created: 2, unchanged: 0, failed: 0 });
    const before = await listed(h);
    const again = await synced(h);
    expect(again.counts).toMatchObject({ created: 0, updated: 0, unchanged: 2, conflicts: 0, failed: 0 });
    expect(again.status).toBe("succeeded");
    expect(await listed(h)).toEqual(before);
    expect(await db.collection("customer_sync_links").countDocuments({ ownerId: h.owner })).toBe(2);
  });

  it("applies provider changes to a customer nobody edited here", async () => {
    const h = harness();
    await connect(h);
    h.records.push(acme());
    await synced(h);
    h.records[0] = acme({ city: "New Town" });
    expect((await synced(h)).counts).toMatchObject({ created: 0, updated: 1 });
    expect(await cityOf(h)).toBe("New Town");
  });

  it("links a record to an existing customer by name or billing email instead of creating one", async () => {
    const h = harness();
    await connect(h);
    await customers.create(h.owner, { ...customerInput, name: "Acme", billingEmail: "old@acme.test" });
    await customers.create(h.owner, { ...customerInput, name: "Other", billingEmail: "billing@birch.test" });
    h.records.push(acme(), rec("x2", { ...BASE, name: "Birch Ltd", email: "BILLING@birch.test" }));
    expect((await synced(h)).counts).toMatchObject({ created: 0, linked: 2, failed: 0 });
    expect(await listed(h)).toHaveLength(2);
    expect((await synced(h)).counts).toMatchObject({ linked: 0, unchanged: 2 });
  });

  it("links to an archived customer when no active one matches, preferring the active one", async () => {
    const h = harness();
    await connect(h);
    const archived = await customers.create(h.owner, { ...customerInput, name: "Acme", billingEmail: "a@acme.test" });
    await customers.archive(h.owner, (archived as { id: string }).id);
    await customers.create(h.owner, { ...customerInput, name: "Acme Two", billingEmail: "billing@acme.test" }, true);
    h.records.push(acme());
    await synced(h);
    const link = (await store.listLinks(h.owner, "xero"))[0];
    expect(link.customerId).not.toBe((archived as { id: string }).id);
  });

  it("does not link two provider records to one customer", async () => {
    const h = harness();
    await connect(h);
    h.records.push(acme(), rec("x2", { ...BASE, name: "Acme", email: "billing@acme.test" }));
    const run = await synced(h);
    expect(run.counts).toMatchObject({ created: 1, failed: 1 });
    expect(run.errors[0]).toMatchObject({ externalId: "x2", name: "Acme" });
    expect(run.errors[0].message).toContain("already synced from another Xero record");
    expect(await listed(h)).toHaveLength(1);
  });

  it("creates a new customer when the linked one was deleted", async () => {
    const h = harness();
    await connect(h);
    h.records.push(acme());
    await synced(h);
    await customers.remove(h.owner, (await listed(h))[0].id, async () => false);
    expect((await synced(h)).counts).toMatchObject({ created: 1 });
    expect(await listed(h)).toHaveLength(1);
  });

  it("never reads or writes another owner's customers", async () => {
    const a = harness();
    const b = { ...harness(), owner: newOwner() };
    await connect(a);
    await connect(b);
    a.records.push(acme());
    b.records.push(acme());
    await synced(a);
    await synced(b);
    expect(await listed(a)).toHaveLength(1);
    expect(await listed(b)).toHaveLength(1);
    expect(await db.collection("customer_sync_links").countDocuments({ externalId: "x1" })).toBeGreaterThanOrEqual(2);
  });

  it("refuses an overlapping sync of the same provider and releases the lease afterwards", async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const h = harness({ fetchCustomers: async () => (await gate, { records: [], errors: [] }) });
    await connect(h);
    const first = h.service.sync(h.owner, "xero");
    await vi.waitFor(async () =>
      expect(await db.collection("customer_sync_locks").countDocuments({ _id: `${h.owner}:xero` as never })).toBe(1),
    );
    expect(await h.service.sync(h.owner, "xero")).toEqual({ ok: false, problem: "busy" });
    release();
    expect((await first).ok).toBe(true);
    expect((await h.service.sync(h.owner, "xero")).ok).toBe(true);
  });

  it("needs a connection and a token key", async () => {
    const h = harness();
    expect(await h.service.sync(h.owner, "xero")).toEqual({ ok: false, problem: "not-connected" });
    const nokey = harness({}, { key: null });
    await store.saveConnection({ ownerId: nokey.owner, provider: "xero", tokens: "x", accountId: "a", mapping: MAPPING, connectedAt: now() });
    expect(await nokey.service.sync(nokey.owner, "xero")).toEqual({ ok: false, problem: "not-configured" });
  });
});

describe("sync: conflict rule", () => {
  async function linked() {
    const h = harness();
    await connect(h);
    h.records.push(acme());
    await synced(h);
    const [row] = await listed(h);
    const edit = async (over: Record<string, string>) => {
      const current = (await customers.get(h.owner, row.id)) as Parameters<typeof customers.update>[2];
      return customers.update(h.owner, row.id, { ...current, ...over }, true);
    };
    return { h, id: row.id, edit };
  }

  it("keeps the local edit and lists the conflict when both sides changed", async () => {
    const { h, edit } = await linked();
    await edit({ city: "Local City" });
    h.records[0] = acme({ city: "Provider City" });
    const run = await synced(h);
    expect(run.counts).toMatchObject({ conflicts: 1, updated: 0, unchanged: 0 });
    expect(run.conflicts).toEqual([
      { externalId: "x1", customerId: expect.any(String), customerName: "Acme", field: "city", local: "Local City", provider: "Provider City" },
    ]);
    expect((await h.service.overview(h.owner))[0].run?.conflicts).toHaveLength(1);
    expect(await cityOf(h)).toBe("Local City");
  });

  it("reports the same conflict again until the values agree", async () => {
    const { h, edit } = await linked();
    await edit({ city: "Local City" });
    h.records[0] = acme({ city: "Provider City" });
    await synced(h);
    expect((await synced(h)).counts.conflicts).toBe(1);
    await edit({ city: "Provider City" });
    const agreed = await synced(h);
    expect(agreed.counts).toMatchObject({ conflicts: 0, unchanged: 1 });
    h.records[0] = acme({ city: "Later" });
    expect((await synced(h)).counts).toMatchObject({ updated: 1, conflicts: 0 });
  });

  it("applies unconflicted fields while a different field conflicts", async () => {
    const { h, edit } = await linked();
    await edit({ city: "Local City" });
    h.records[0] = acme({ city: "Provider City", currency: "USD" });
    const run = await synced(h);
    expect(run.counts).toMatchObject({ updated: 1, conflicts: 1 });
    expect((await customers.get(h.owner, (await listed(h))[0].id))?.defaultCurrency).toBe("USD");
  });

  it("keeps a local edit when the provider value did not change", async () => {
    const { h, edit } = await linked();
    await edit({ city: "Local City" });
    const run = await synced(h);
    expect(run.counts).toMatchObject({ conflicts: 0, updated: 0, unchanged: 1 });
    expect(await cityOf(h)).toBe("Local City");
  });

  it("treats a field the link never recorded as in agreement with the customer", async () => {
    const { h, id } = await linked();
    await store.saveLink({ ownerId: h.owner, provider: "xero", externalId: "x1", customerId: id, values: { name: "Acme" }, syncedAt: now() });
    const run = await synced(h);
    expect(run.counts).toMatchObject({ unchanged: 1, conflicts: 0 });
    expect((await store.listLinks(h.owner, "xero"))[0].values.city).toBe("Town");
  });

  it("skips a field the mapping no longer fills", async () => {
    const { h } = await linked();
    await h.service.saveMapping(h.owner, "xero", { name: "name", billingEmail: "email" });
    h.records[0] = acme({ city: "Elsewhere" });
    expect((await synced(h)).counts).toMatchObject({ unchanged: 1, updated: 0 });
  });

  it("records a failure when the provider value is invalid for a customer", async () => {
    const { h } = await linked();
    h.records[0] = acme({ email: "not-an-email" });
    const run = await synced(h);
    expect(run.status).toBe("failed");
    expect(run.errors).toEqual([{ externalId: "x1", name: "Acme", message: expect.stringContaining("") }]);
    expect(run.errors[0].message.length).toBeGreaterThan(0);
  });

  it("records a failure when the customer cannot be updated", async () => {
    const failing = { ...customers, update: async () => ({ notFound: true }) } as unknown as CustomerService;
    const h = harness({}, { customers: failing });
    await connect(h);
    h.records.push(acme());
    await synced(h);
    h.records[0] = acme({ city: "Else" });
    const run = await synced(h);
    expect(run.errors[0].message).toBe("The customer could not be updated.");
  });
});

describe("sync: failures", () => {
  it("syncs the valid records and reports each failed one with a reason", async () => {
    const h = harness();
    await connect(h);
    h.records.push(acme(), rec("bad", { ...BASE, name: "Broken", email: "nope" }), rec("blank", { name: "", email: "" }));
    const run = await synced(h);
    expect(run.status).toBe("partial");
    expect(run.counts).toMatchObject({ created: 1, failed: 2 });
    expect(run.errors.map((error) => [error.externalId, error.name])).toEqual([["bad", "Broken"], ["blank", "blank"]]);
    expect(await listed(h)).toHaveLength(1);
  });

  it("includes records the provider sent in the wrong shape", async () => {
    const h = harness({ fetchCustomers: async () => ({ records: [acme()], errors: [{ id: "weird", message: "The record did not have the expected shape." }] }) });
    await connect(h);
    const run = await synced(h);
    expect(run.status).toBe("partial");
    expect(run.errors).toEqual([{ externalId: "weird", name: "weird", message: "The record did not have the expected shape." }]);
  });

  it("is failed when nothing could be synced, and a retry fixes only what failed", async () => {
    const h = harness();
    await connect(h);
    h.records.push(rec("bad", { ...BASE, name: "Broken", email: "nope" }));
    expect((await synced(h)).status).toBe("failed");
    h.records[0] = rec("bad", { ...BASE, name: "Broken", email: "ok@broken.test" });
    h.records.push(acme());
    const retry = await synced(h);
    expect(retry).toMatchObject({ status: "succeeded", counts: { created: 2, failed: 0 } });
    expect((await synced(h)).counts).toMatchObject({ created: 0, unchanged: 2 });
  });

  it("stops at the plan limit with a clear reason and no extra customer", async () => {
    const h = harness();
    await connect(h);
    const limit = PLANS.free.activeCustomerLimit as number;
    for (let i = 0; i < limit; i += 1) {
      await customers.create(h.owner, { ...customerInput, name: `Existing ${i}`, billingEmail: `e${i}@x.test` });
    }
    h.records.push(acme());
    const run = await synced(h);
    expect(run.errors[0].message).toBe("The active customer limit for your plan was reached.");
    expect(await listed(h)).toHaveLength(limit);
  });

  it("reports a create that failed for another reason", async () => {
    const failing = { ...customers, create: async () => ({ ok: false, errors: {} }) } as unknown as CustomerService;
    const h = harness({}, { customers: failing });
    await connect(h);
    h.records.push(acme());
    expect((await synced(h)).errors[0].message).toBe("The customer could not be created.");
  });

  it("with no name mapped, records fail validation instead of crashing", async () => {
    const h = harness();
    await connect(h);
    await store.setMapping(h.owner, "xero", {});
    h.records.push(acme());
    expect((await synced(h)).status).toBe("failed");
  });

  it("records a provider error as a failed run with its plain message and keeps it", async () => {
    const h = harness({ fetchCustomers: async () => Promise.reject(new ProviderError("Xero could not be reached. Try again later.")) });
    await connect(h);
    const run = await synced(h);
    expect(run).toMatchObject({ status: "failed", message: "Xero could not be reached. Try again later.", counts: { created: 0 } });
    expect((await h.service.overview(h.owner))[0].run?.message).toBe(run.message);
  });

  it("hides the detail of an unexpected error", async () => {
    const h = harness({ fetchCustomers: async () => Promise.reject(new Error("secret-token-abc")) });
    await connect(h);
    const run = await synced(h);
    expect(run.message).toBe("Xero could not be synced. Try again.");
    expect(JSON.stringify(run)).not.toContain("secret-token-abc");
  });
});

describe("sync: tokens", () => {
  it("refreshes expired tokens and saves the new ones sealed", async () => {
    const refreshed = { accessToken: "NEW", refreshToken: "R2", expiresAt: Number.MAX_SAFE_INTEGER, accountId: "a" };
    const fetchCustomers = vi.fn(async () => ({ records: [], errors: [] }));
    const h = harness({
      exchange: async () => ({ ...refreshed, accessToken: "OLD", expiresAt: 1 }),
      refresh: async () => refreshed,
      fetchCustomers,
    });
    await connect(h);
    await synced(h);
    expect(fetchCustomers).toHaveBeenCalledWith(refreshed);
    const stored = (await store.findConnection(h.owner, "xero"))?.tokens as string;
    expect(stored).not.toContain("NEW");
    expect(JSON.parse(open(stored, key)).accessToken).toBe("NEW");
    await synced(h);
    expect(fetchCustomers).toHaveBeenLastCalledWith(refreshed);
  });

  it("fails the run, with a plain message, when the saved tokens cannot be read", async () => {
    const h = harness();
    await store.saveConnection({ ownerId: h.owner, provider: "xero", tokens: "garbage", accountId: "a", mapping: MAPPING, connectedAt: now() });
    const run = await synced(h);
    expect(run.status).toBe("failed");
    expect(run.message).toBe("The saved Xero connection could not be read. Disconnect and connect again.");
  });
});

describe("clock", () => {
  it("uses the system clock when none is given", async () => {
    const service = createSyncService({
      adapters: { xero: createFakeAdapter("xero"), quickbooks: createFakeAdapter("quickbooks"), hubspot: createFakeAdapter("hubspot") },
      key,
      customers,
      customerStore: createCustomerStore(db),
      store,
    });
    const owner = newOwner();
    const begun = await service.beginConnect(owner, "xero", "https://app/cb");
    const state = new URL((begun as { url: string }).url).searchParams.get("state") as string;
    expect(await service.completeConnect(owner, "xero", { code: "fake", state }, "https://app/cb")).toEqual({ ok: true });
    expect((await service.sync(owner, "xero")).ok).toBe(true);
    expect((await store.latestRun(owner, "xero"))?.finishedAt.getTime()).toBeGreaterThan(Date.now() - 60_000);
  });
});
