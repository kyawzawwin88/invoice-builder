// @vitest-environment node
import type { Db } from "mongodb";
import { person, plans, setupWorkspaces } from "./plan-test-support";
import { createCustomerService, type CustomerService } from "./service";
import { createCustomerStore, type CustomerStore } from "./store";

const { workspace, db } = setupWorkspaces("customer_plan_limit_reconcile_test");

const counts = () => db().collection<{ _id: string; active: number }>("customer_active_counts");
const counter = async (ownerId: string) => (await counts().findOne({ _id: ownerId }))?.active;
const boom = (message: string) => async (): Promise<never> => {
  throw new Error(message);
};

/** A store over `base` whose named methods are replaced. */
const withStore = (base: CustomerStore, overrides: Partial<CustomerStore>): CustomerService =>
  createCustomerService({ ...base, ...overrides }, undefined, plans);

/** A `Db` that pauses the first `method` call on `customers` right after it ran, until `release` is called. */
function pausedAfter(method: string) {
  let release!: () => void;
  let reached!: () => void;
  const hit = new Promise<void>((resolve) => (reached = resolve));
  const gate = new Promise<void>((resolve) => (release = resolve));
  let paused = false;
  const view = new Proxy(db(), {
    get(target, prop) {
      if (prop !== "collection") {
        const value = Reflect.get(target, prop) as unknown;
        return typeof value === "function" ? value.bind(target) : value;
      }
      return (name: string) => {
        const collection = target.collection(name);
        return name !== "customers"
          ? collection
          : new Proxy(collection, {
              get(c, key) {
                const value = Reflect.get(c, key) as unknown;
                if (key !== method || typeof value !== "function") {
                  return typeof value === "function" ? value.bind(c) : value;
                }
                return async (...args: unknown[]) => {
                  const result = await value.apply(c, args);
                  if (!paused) {
                    paused = true;
                    reached();
                    await gate;
                  }
                  return result;
                };
              },
            });
      };
    },
  }) as Db;
  return { store: createCustomerStore(view), hit, release };
}

describe("a status change racing the first create on a workspace with no counter", () => {
  it("archive: the counter still matches the active customers and the limit holds", async () => {
    const { ownerId, store, add } = await workspace();
    const id = await add("One");
    await counts().deleteOne({ _id: ownerId });
    const slow = pausedAfter("updateOne");
    const archiving = createCustomerService(slow.store, undefined, plans).archive(ownerId, id);
    await slow.hit;
    const created = await createCustomerService(store, undefined, plans).create(ownerId, person("Two"));
    slow.release();
    expect(await archiving).toBe(true);
    const service = createCustomerService(store, undefined, plans);
    const active = await store.countActive(ownerId);
    expect(await counter(ownerId)).toBe(active);
    expect(active).toBeLessThanOrEqual(1);
    expect(created.ok).toBe(false);
    expect((await service.create(ownerId, person("Three"))).ok).toBe(true);
    expect((await service.create(ownerId, person("Four"))).ok).toBe(false);
    expect(await counter(ownerId)).toBe(1);
  });

  it("delete: the counter still matches the active customers and the limit holds", async () => {
    const { ownerId, store, add } = await workspace();
    const id = await add("One");
    await counts().deleteOne({ _id: ownerId });
    const slow = pausedAfter("findOneAndDelete");
    const deleting = createCustomerService(slow.store, undefined, plans).remove(ownerId, id, async () => false);
    await slow.hit;
    const service = createCustomerService(store, undefined, plans);
    const created = await service.create(ownerId, person("Two"));
    slow.release();
    expect(await deleting).toBe("deleted");
    expect(created.ok).toBe(false);
    expect(await counter(ownerId)).toBe(await store.countActive(ownerId));
    expect((await service.create(ownerId, person("Three"))).ok).toBe(true);
    expect((await service.create(ownerId, person("Four"))).ok).toBe(false);
  });
});

describe("a write whose acknowledgment is lost", () => {
  it("create: keeps the slot when the insert committed, so the next create is refused", async () => {
    const { ownerId, service, store, add } = await workspace("tiny");
    await add("One");
    const lossy = withStore(store, {
      insert: async (doc) => {
        await store.insert(doc);
        throw new Error("ack lost");
      },
    });
    await expect(lossy.create(ownerId, person("Two"))).rejects.toThrow("ack lost");
    expect(await counter(ownerId)).toBe(2);
    expect(await service.listSummaries(ownerId)).toHaveLength(2);
    expect(await service.create(ownerId, person("Three"))).toMatchObject({ ok: false, limitReached: { limit: 2 } });
  });

  it("create: releases the slot when the insert did not commit", async () => {
    const { ownerId, service, store, add } = await workspace("tiny");
    await add("One");
    await expect(withStore(store, { insert: boom("down") }).create(ownerId, person("Two"))).rejects.toThrow("down");
    expect(await counter(ownerId)).toBe(1);
    expect((await service.create(ownerId, person("Two"))).ok).toBe(true);
  });

  it("create: keeps the slot when the reconcile read fails too", async () => {
    const { ownerId, service, store, add } = await workspace("tiny");
    await add("One");
    const lossy = withStore(store, {
      insert: async (doc) => {
        await store.insert(doc);
        throw new Error("ack lost");
      },
      countStored: boom("read failed"),
    });
    await expect(lossy.create(ownerId, person("Two"))).rejects.toThrow("ack lost");
    expect(await counter(ownerId)).toBe(2);
    expect((await service.create(ownerId, person("Three"))).ok).toBe(false);
  });

  it("unarchive: keeps the slot when the update committed", async () => {
    const { ownerId, service, store, add } = await workspace();
    const id = await add("One");
    await service.archive(ownerId, id);
    const lossy = withStore(store, {
      unarchiveOwned: async (...args) => {
        await store.unarchiveOwned(...args);
        throw new Error("ack lost");
      },
    });
    await expect(lossy.unarchive(ownerId, id)).rejects.toThrow("ack lost");
    expect(await counter(ownerId)).toBe(1);
    expect(await store.countActive(ownerId)).toBe(1);
    expect((await service.create(ownerId, person("Two"))).ok).toBe(false);
  });

  it("unarchive: releases the slot when the update did not commit", async () => {
    const { ownerId, service, store, add } = await workspace();
    const id = await add("One");
    await service.archive(ownerId, id);
    await expect(withStore(store, { unarchiveOwned: boom("down") }).unarchive(ownerId, id)).rejects.toThrow("down");
    expect(await counter(ownerId)).toBe(0);
    expect((await service.unarchive(ownerId, id)).ok).toBe(true);
  });

  it("unarchive: keeps the slot when the reconcile read fails too", async () => {
    const { ownerId, service, store, add } = await workspace();
    const id = await add("One");
    await service.archive(ownerId, id);
    const lossy = withStore(store, { unarchiveOwned: boom("down"), isActive: boom("read failed") });
    await expect(lossy.unarchive(ownerId, id)).rejects.toThrow("down");
    expect(await counter(ownerId)).toBe(1);
  });

  it("import: keeps a slot for each row a partial insertMany stored, and releases the rest", async () => {
    const { ownerId, service, store } = await workspace("small");
    const partial = withStore(store, {
      insertMany: async (docs) => {
        await store.insertMany(docs.slice(0, 1));
        throw new Error("cut off");
      },
    });
    await expect(partial.importCustomers(ownerId, [person("A"), person("B")])).rejects.toThrow("cut off");
    expect(await counter(ownerId)).toBe(1);
    expect(await service.listSummaries(ownerId)).toHaveLength(1);
    expect((await service.create(ownerId, person("C"))).ok).toBe(true);
    expect((await service.create(ownerId, person("D"))).ok).toBe(true);
    expect((await service.create(ownerId, person("E"))).ok).toBe(false);
  });
});
