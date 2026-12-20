// @vitest-environment node
import { PLANS } from "./plan";
import type { CustomerService } from "./service-types";
import { ProviderError } from "./sync-providers";
import {
  acme,
  BASE,
  cityOf,
  connect,
  harness,
  listed,
  MAPPING,
  newOwner,
  now,
  rec,
  setupSyncDatabase,
  shared,
  synced,
} from "./sync-service-test-support";
import { customerInput } from "./test-support";

setupSyncDatabase("sync_records_test");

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
    expect(await shared.db.collection("customer_sync_links").countDocuments({ ownerId: h.owner })).toBe(2);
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
    await shared.customers.create(h.owner, { ...customerInput, name: "Acme", billingEmail: "old@acme.test" });
    await shared.customers.create(h.owner, { ...customerInput, name: "Other", billingEmail: "billing@birch.test" });
    h.records.push(acme(), rec("x2", { ...BASE, name: "Birch Ltd", email: "BILLING@birch.test" }));
    expect((await synced(h)).counts).toMatchObject({ created: 0, linked: 2, failed: 0 });
    expect(await listed(h)).toHaveLength(2);
    expect((await synced(h)).counts).toMatchObject({ linked: 0, unchanged: 2 });
  });

  it("links to an archived customer when no active one matches, preferring the active one", async () => {
    const h = harness();
    await connect(h);
    const archived = await shared.customers.create(h.owner, { ...customerInput, name: "Acme", billingEmail: "a@acme.test" });
    await shared.customers.archive(h.owner, (archived as { id: string }).id);
    await shared.customers.create(h.owner, { ...customerInput, name: "Acme Two", billingEmail: "billing@acme.test" }, true);
    h.records.push(acme());
    await synced(h);
    const link = (await shared.store.listLinks(h.owner, "xero"))[0];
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
    await shared.customers.remove(h.owner, (await listed(h))[0].id, async () => false);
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
    expect(await shared.db.collection("customer_sync_links").countDocuments({ externalId: "x1" })).toBeGreaterThanOrEqual(2);
  });

  it("refuses an overlapping sync of the same provider and releases the lease afterwards", async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const h = harness({ fetchCustomers: async () => (await gate, { records: [], errors: [] }) });
    await connect(h);
    const first = h.service.sync(h.owner, "xero");
    await vi.waitFor(async () =>
      expect(await shared.db.collection("customer_sync_locks").countDocuments({ _id: `${h.owner}:xero` as never })).toBe(1),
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
    await shared.store.saveConnection({ ownerId: nokey.owner, provider: "xero", tokens: "x", accountId: "a", mapping: MAPPING, connectedAt: now() });
    expect(await nokey.service.sync(nokey.owner, "xero")).toEqual({ ok: false, problem: "not-configured" });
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
      await shared.customers.create(h.owner, { ...customerInput, name: `Existing ${i}`, billingEmail: `e${i}@x.test` });
    }
    h.records.push(acme());
    const run = await synced(h);
    expect(run.errors[0].message).toBe("The active customer limit for your plan was reached.");
    expect(await listed(h)).toHaveLength(limit);
  });

  it("reports a create that failed for another reason", async () => {
    const failing = { ...shared.customers, create: async () => ({ ok: false, errors: {} }) } as unknown as CustomerService;
    const h = harness({}, { customers: failing });
    await connect(h);
    h.records.push(acme());
    expect((await synced(h)).errors[0].message).toBe("The customer could not be created.");
  });

  it("with no name mapped, records fail validation instead of crashing", async () => {
    const h = harness();
    await connect(h);
    await shared.store.setMapping(h.owner, "xero", {});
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
