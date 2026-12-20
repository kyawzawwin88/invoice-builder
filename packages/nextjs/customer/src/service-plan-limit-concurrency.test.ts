// @vitest-environment node
import { person, plans, setupWorkspaces } from "./plan-test-support";
import { createActiveCounter } from "./active-counter";
import { createCustomerService } from "./service";

const { workspace, db } = setupWorkspaces("customer_plan_limit_concurrency_test");

const counts = () => db().collection<{ _id: string; active: number }>("customer_active_counts");
const counter = async (ownerId: string) => (await counts().findOne({ _id: ownerId }))?.active;

describe("active customer counter", () => {
  it("lets exactly the remaining capacity through when creates race at the limit", async () => {
    const { ownerId, service, add } = await workspace("small");
    await add("Existing");
    const results = await Promise.all(["A", "B", "C", "D", "E", "F"].map((n) => service.create(ownerId, person(n))));
    expect(results.filter((r) => r.ok)).toHaveLength(2);
    expect(results.filter((r) => !r.ok && "limitReached" in r)).toHaveLength(4);
    expect(await service.listSummaries(ownerId)).toHaveLength(3);
    expect(await counter(ownerId)).toBe(3);
  });

  it("cannot overshoot when a request stalls between taking its slot and writing", async () => {
    const { ownerId, service, store, add } = await workspace("tiny");
    await add("One");
    let resume!: () => void;
    let reachedInsert!: () => void;
    const paused = new Promise<void>((r) => (reachedInsert = r));
    const gate = new Promise<void>((r) => (resume = r));
    const stalled = createCustomerService(
      {
        ...store,
        insert: async (doc) => {
          reachedInsert();
          await gate;
          return store.insert(doc);
        },
      },
      undefined,
      plans,
    );

    const first = stalled.create(ownerId, person("Slow"));
    await paused;
    // The paused request already holds the last slot, however long it stays paused.
    expect(await service.create(ownerId, person("Fast"))).toMatchObject({ ok: false, limitReached: { limit: 2 } });
    resume();
    expect(await first).toMatchObject({ ok: true });
    expect(await service.listSummaries(ownerId)).toHaveLength(2);
    expect(await counter(ownerId)).toBe(2);
  });

  it("gives the slot back when the write throws", async () => {
    const { ownerId, service, store, add } = await workspace("tiny");
    await add("One");
    const failing = createCustomerService(
      {
        ...store,
        insert: async () => {
          throw new Error("insert failed");
        },
      },
      undefined,
      plans,
    );
    await expect(failing.create(ownerId, person("Two"))).rejects.toThrow("insert failed");
    expect(await counter(ownerId)).toBe(1);
    expect((await service.create(ownerId, person("Two"))).ok).toBe(true);
    expect((await service.create(ownerId, person("Three"))).ok).toBe(false);
  });

  it("gives every slot back when the failed bulk insert counts cannot be read", async () => {
    const { ownerId, service, store } = await workspace("small");
    const failing = createCustomerService(
      {
        ...store,
        insertMany: async () => {
          throw new Error("insert failed");
        },
        countStored: async () => {
          throw new Error("count failed");
        },
      },
      undefined,
      plans,
    );
    await expect(failing.importCustomers(ownerId, [person("A"), person("B")])).rejects.toThrow("insert failed");
    expect(await counter(ownerId)).toBe(2);
    expect(await service.listSummaries(ownerId)).toHaveLength(0);
  });

  it("classifies an import again when another request took the slots first", async () => {
    const { ownerId, store, add } = await workspace("small");
    await add("Existing");
    let refuse = true;
    const racing = createCustomerService(
      {
        ...store,
        reserveActive: async (...args) => {
          if (refuse) {
            refuse = false;
            return false;
          }
          return store.reserveActive(...args);
        },
      },
      undefined,
      plans,
    );
    const result = await racing.importCustomers(ownerId, [person("A"), person("B"), person("C")]);
    expect(result.created).toBe(2);
    expect(await counter(ownerId)).toBe(3);
  });

  it("frees a slot on archive, and only once", async () => {
    const { ownerId, service, add } = await workspace("tiny");
    const id = await add("One");
    await add("Two");
    expect(await service.archive(ownerId, id)).toBe(true);
    expect(await service.archive(ownerId, id)).toBe(true);
    expect(await counter(ownerId)).toBe(1);
    expect(await service.archive(ownerId, "nope")).toBe(false);
    expect((await service.create(ownerId, person("Three"))).ok).toBe(true);
    expect((await service.create(ownerId, person("Four"))).ok).toBe(false);
  });

  it("frees a slot when an active customer is deleted, but not an archived one", async () => {
    const { ownerId, service, add } = await workspace("tiny");
    const active = await add("One");
    const archived = await add("Two");
    await service.archive(ownerId, archived);
    expect(await service.remove(ownerId, archived, async () => false)).toBe("deleted");
    expect(await counter(ownerId)).toBe(1);
    expect(await service.remove(ownerId, active, async () => false)).toBe("deleted");
    expect(await counter(ownerId)).toBe(0);
    expect(await service.remove(ownerId, active, async () => false)).toBe("notFound");
    expect(await service.remove(ownerId, "nope", async () => false)).toBe("notFound");
    expect(await counter(ownerId)).toBe(0);
  });

  it("unarchives only a customer that is archived", async () => {
    const { ownerId, service, store, add } = await workspace("tiny");
    const id = await add("One");
    await service.archive(ownerId, id);
    expect(await store.unarchiveOwned(id, ownerId, new Date())).toBe(true);
    expect(await store.unarchiveOwned(id, ownerId, new Date())).toBe(false);
    expect(await store.unarchiveOwned("nope", ownerId, new Date())).toBe(false);
  });

  it("returns the slot of an unarchive that lost a race to another unarchive", async () => {
    const { ownerId, service, store, add } = await workspace("small");
    const id = await add("One");
    await service.archive(ownerId, id);
    const results = await Promise.all([service.unarchive(ownerId, id), service.unarchive(ownerId, id)]);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(await counter(ownerId)).toBe(1);
    expect(await store.countActive(ownerId)).toBe(1);
  });

  it("builds the counter from existing customers, once, when creates race on a workspace that has none", async () => {
    const { ownerId, service, add, store } = await workspace("small");
    await add("A");
    await add("B");
    await counts().deleteOne({ _id: ownerId });
    expect(await counter(ownerId)).toBeUndefined();
    const results = await Promise.all(["C", "D", "E", "F"].map((n) => service.create(ownerId, person(n))));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await counter(ownerId)).toBe(3);
    expect(await store.countActive(ownerId)).toBe(3);
    expect(await service.listSummaries(ownerId)).toHaveLength(3);
  });
});

describe("active counter initialisation", () => {
  it("rethrows an insert error that is not a duplicate key", async () => {
    const failing = {
      collection: () => ({
        findOne: async () => null,
        insertOne: async () => {
          throw new Error("disk full");
        },
      }),
    };
    const counter = createActiveCounter(failing as never, async () => 0);
    await expect(counter.count("owner")).rejects.toThrow("disk full");
  });
});
