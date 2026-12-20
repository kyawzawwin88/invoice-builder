// @vitest-environment node
import { DEFAULT_PLAN, PLANS } from "./plan";
import { person, setupWorkspaces } from "./plan-test-support";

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
});
