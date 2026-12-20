// @vitest-environment node
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createCustomerService } from "./service";
import { createCustomerStore } from "./store";
import { customerInput as input, startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("customer_test");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

describe("customer service archiving", () => {
  const ids = async (service: ReturnType<typeof createCustomerService>, owner: string) => {
    const a = await service.create(owner, { ...input, name: "Active" });
    const b = await service.create(owner, {
      ...input,
      name: "Retired",
      billingEmail: "retired@acme.test",
    });
    return { active: a.ok ? a.id : "", retired: b.ok ? b.id : "" };
  };

  it("counts only the owner's active customers", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const { retired } = await ids(service, "user-count");
    await service.create("user-count-other", input);
    expect(await service.countActive("user-count")).toBe(2);
    await service.archive("user-count", retired);
    expect(await service.countActive("user-count")).toBe(1);
    expect(await service.countActive("nobody")).toBe(0);
  });

  it("archives and unarchives, changing the stored state", async () => {
    const at = new Date("2026-02-03T00:00:00Z");
    const service = createCustomerService(createCustomerStore(db), () => at);
    const { retired } = await ids(service, "user-a1");

    expect(await service.getDetail("user-a1", retired)).toMatchObject({ archived: false });
    expect(await service.archive("user-a1", retired)).toBe(true);
    expect(await service.getDetail("user-a1", retired)).toMatchObject({ archived: true });
    expect(await db.collection("customers").findOne({ ownerId: "user-a1", name: "Retired" })).toMatchObject({
      archivedAt: at,
      updatedAt: at,
    });
    expect(await service.unarchive("user-a1", retired)).toEqual({ ok: true });
    expect(await service.getDetail("user-a1", retired)).toMatchObject({ archived: false });
    expect(await db.collection("customers").findOne({ ownerId: "user-a1", name: "Retired" })).not.toHaveProperty("archivedAt");
  });

  it("hides archived customers from the picker list, except the one still linked", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const { retired } = await ids(service, "user-a2");
    await service.archive("user-a2", retired);

    expect((await service.list("user-a2")).map((c) => c.name)).toEqual(["Active"]);
    const kept = await service.list("user-a2", retired.toUpperCase());
    expect(kept.map((c) => [c.name, c.archived])).toEqual([["Active", undefined], ["Retired", true]]);
    expect((await service.listSummaries("user-a2")).map((c) => [c.name, c.archived])).toEqual([
      ["Active", false],
      ["Retired", true],
    ]);
  });

  it("keeps editing and reading an archived customer working", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const { retired } = await ids(service, "user-a3");
    await service.archive("user-a3", retired);
    expect(await service.update("user-a3", retired, { ...input, name: "Renamed", billingEmail: "retired@acme.test" })).toEqual({ ok: true });
    expect(await service.get("user-a3", retired)).toMatchObject({ name: "Renamed" });
    expect(await service.getDetail("user-a3", retired)).toMatchObject({ archived: true });
  });

  it("refuses archive, unarchive, detail and delete for another user's, unknown and malformed ids", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const { retired } = await ids(service, "user-a4");
    const never = async () => {
      throw new Error("must not check invoices");
    };
    for (const id of [retired, "ffffffffffffffffffffffff", "nope"]) {
      expect(await service.archive("intruder", id)).toBe(false);
      expect(await service.unarchive("intruder", id)).toEqual({ ok: false, notFound: true });
      expect(await service.getDetail("intruder", id)).toBeNull();
      expect(await service.remove("intruder", id, never)).toBe("notFound");
    }
    expect(await service.getDetail("user-a4", retired)).toMatchObject({ archived: false });
  });

  it("deletes a customer with no invoices", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const { retired } = await ids(service, "user-a5");
    expect(await service.remove("user-a5", retired, async () => false)).toBe("deleted");
    expect(await service.get("user-a5", retired)).toBeNull();
    expect(await service.remove("user-a5", retired, async () => false)).toBe("notFound");
  });

  it("refuses to delete a customer that has invoices and keeps it", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const { retired } = await ids(service, "user-a6");
    expect(await service.remove("user-a6", retired, async () => true)).toBe("hasInvoices");
    expect(await service.get("user-a6", retired)).not.toBeNull();
  });

  it("reports not found when the customer disappears before the delete", async () => {
    const store = createCustomerStore(db);
    const service = createCustomerService(store);
    const { retired } = await ids(service, "user-a7");
    expect(await store.deleteOwned("nope", "user-a7")).toBe(false);
    expect(await service.remove("user-a7", retired, async () => {
      await store.deleteOwned(retired, "user-a7");
      return false;
    })).toBe("notFound");
  });
});
