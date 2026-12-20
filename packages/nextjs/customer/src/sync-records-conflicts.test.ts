// @vitest-environment node
import type { CustomerService } from "./service-types";
import {
  acme,
  cityOf,
  connect,
  harness,
  listed,
  now,
  setupSyncDatabase,
  shared,
  synced,
} from "./sync-service-test-support";

setupSyncDatabase("sync_records_conflicts_test");

describe("sync: conflict rule", () => {
  async function linked() {
    const h = harness();
    await connect(h);
    h.records.push(acme());
    await synced(h);
    const [row] = await listed(h);
    const edit = async (over: Record<string, string>) => {
      const current = (await shared.customers.get(h.owner, row.id)) as Parameters<typeof shared.customers.update>[2];
      return shared.customers.update(h.owner, row.id, { ...current, ...over }, true);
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
    expect((await shared.customers.get(h.owner, (await listed(h))[0].id))?.defaultCurrency).toBe("USD");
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
    await shared.store.saveLink({ ownerId: h.owner, provider: "xero", externalId: "x1", customerId: id, values: { name: "Acme" }, syncedAt: now() });
    const run = await synced(h);
    expect(run.counts).toMatchObject({ unchanged: 1, conflicts: 0 });
    expect((await shared.store.listLinks(h.owner, "xero"))[0].values.city).toBe("Town");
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
    const failing = { ...shared.customers, update: async () => ({ notFound: true }) } as unknown as CustomerService;
    const h = harness({}, { customers: failing });
    await connect(h);
    h.records.push(acme());
    await synced(h);
    h.records[0] = acme({ city: "Else" });
    const run = await synced(h);
    expect(run.errors[0].message).toBe("The customer could not be updated.");
  });
});
