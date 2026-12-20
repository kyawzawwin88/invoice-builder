// @vitest-environment node
import type { Db } from "mongodb";
import { setupWorkspaces } from "./plan-test-support";
import { createCustomerStore } from "./store";

const { db } = setupWorkspaces("customer_store_lock_test");

describe("workspace lock", () => {
  const lockOptions = { leaseMs: 60, waitMs: 40, retryMs: 5 };
  const locks = () => db().collection<{ _id: string }>("customer_workspace_locks");

  it("serializes sections for one workspace and runs other workspaces freely", async () => {
    const store = createCustomerStore(db(), lockOptions);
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
    const store = createCustomerStore(db(), lockOptions);
    await expect(store.withWorkspaceLock("lock-c", async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    expect(await store.withWorkspaceLock("lock-c", async () => 7)).toBe(7);
  });

  it("gives up with an error when a live lock is never released", async () => {
    const store = createCustomerStore(db(), { leaseMs: 5_000, waitMs: 30, retryMs: 5 });
    await locks().insertOne({ _id: "lock-d", token: "other", until: new Date(Date.now() + 5_000) } as never);
    await expect(store.withWorkspaceLock("lock-d", async () => 1)).rejects.toThrow("Timed out");
    await locks().deleteOne({ _id: "lock-d" });
  });

  it("takes over a lock whose lease expired", async () => {
    const store = createCustomerStore(db(), lockOptions);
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
