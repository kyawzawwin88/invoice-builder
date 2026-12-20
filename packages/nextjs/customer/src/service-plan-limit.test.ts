// @vitest-environment node
import { ObjectId } from "mongodb";
import { DEFAULT_PLAN, PLANS } from "./plan";
import { person, plans, setupWorkspaces } from "./plan-test-support";
import { createCustomerService } from "./service";

const { workspace } = setupWorkspaces("customer_plan_limit_test");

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
