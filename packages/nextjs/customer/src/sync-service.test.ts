// @vitest-environment node
import { createCustomerStore } from "./store";
import { open } from "./sync-crypto";
import { createFakeAdapter } from "./sync-providers";
import { createSyncService } from "./sync-service";
import {
  acme,
  advanceClock,
  connect,
  harness,
  key,
  listed,
  MAPPING,
  newOwner,
  now,
  setupSyncDatabase,
  shared,
  synced,
} from "./sync-service-test-support";

setupSyncDatabase("sync_service_test");

describe("connect and disconnect", () => {
  it("connects, stores the tokens sealed and never exposes them", async () => {
    const h = harness();
    expect(await connect(h)).toEqual({ ok: true });
    const stored = await shared.store.findConnection(h.owner, "xero");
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
    advanceClock(11 * 60_000);
    const old = new URL((stale as { url: string }).url).searchParams.get("state") as string;
    expect(await h.service.completeConnect(h.owner, "xero", { code: "c", state: old }, "u")).toEqual(invalid);
    expect(await shared.store.findConnection("someone-else", "xero")).toBeNull();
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
    expect(await shared.store.findConnection(h.owner, "xero")).toBeNull();
  });

  it("disconnect deletes the connection but keeps the customers", async () => {
    const h = harness();
    await connect(h);
    h.records.push(acme());
    await synced(h);
    await h.service.disconnect(h.owner, "xero");
    expect(await shared.store.findConnection(h.owner, "xero")).toBeNull();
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
    const stored = (await shared.store.findConnection(h.owner, "xero"))?.tokens as string;
    expect(stored).not.toContain("NEW");
    expect(JSON.parse(open(stored, key)).accessToken).toBe("NEW");
    await synced(h);
    expect(fetchCustomers).toHaveBeenLastCalledWith(refreshed);
  });

  it("fails the run, with a plain message, when the saved tokens cannot be read", async () => {
    const h = harness();
    await shared.store.saveConnection({ ownerId: h.owner, provider: "xero", tokens: "garbage", accountId: "a", mapping: MAPPING, connectedAt: now() });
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
      customers: shared.customers,
      customerStore: createCustomerStore(shared.db),
      store: shared.store,
    });
    const owner = newOwner();
    const begun = await service.beginConnect(owner, "xero", "https://app/cb");
    const state = new URL((begun as { url: string }).url).searchParams.get("state") as string;
    expect(await service.completeConnect(owner, "xero", { code: "fake", state }, "https://app/cb")).toEqual({ ok: true });
    expect((await service.sync(owner, "xero")).ok).toBe(true);
    expect((await shared.store.latestRun(owner, "xero"))?.finishedAt.getTime()).toBeGreaterThan(Date.now() - 60_000);
  });
});
