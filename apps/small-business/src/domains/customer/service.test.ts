// @vitest-environment node
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createCustomerService } from "./service";
import { createCustomerStore } from "./store";
import { startMongo } from "./test-support";
import { EMPTY_VALUES, type FieldValues } from "./validation";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

const input: FieldValues = {
  ...EMPTY_VALUES,
  name: "Acme",
  billingEmail: "billing@acme.test",
  line1: "1 Main St",
  country: "Singapore",
  taxId: "GST-1",
  defaultCurrency: "SGD",
  defaultPaymentTerms: "14",
};

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("customer_test");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

describe("customer service", () => {
  it("creates a customer owned by the user and reads it back", async () => {
    const at = new Date("2026-01-02T03:04:05Z");
    const service = createCustomerService(createCustomerStore(db), () => at);
    const created = await service.create("user-1", input);
    expect(created.ok).toBe(true);
    const id = created.ok ? created.id : "";

    expect(await service.get("user-1", id)).toEqual(input);
    const stored = await db.collection("customers").findOne({});
    expect(stored).toMatchObject({
      ownerId: "user-1",
      createdAt: at,
      updatedAt: at,
      defaultPaymentTerms: 14,
    });
  });

  it("returns field errors and stores nothing for invalid input", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const before = await db.collection("customers").countDocuments();
    const result = await service.create("user-1", { ...input, name: "" });
    expect(result).toEqual({ ok: false, errors: { name: "Name is required" } });
    expect(await db.collection("customers").countDocuments()).toBe(before);
    expect(await service.update("user-1", "x", { ...input, name: "" })).toEqual({
      ok: false,
      errors: { name: "Name is required" },
    });
  });

  it("updates fields, keeping owner and creation time", async () => {
    const created = new Date("2026-01-01T00:00:00Z");
    const edited = new Date("2026-02-01T00:00:00Z");
    let clock = created;
    const service = createCustomerService(createCustomerStore(db), () => clock);
    const result = await service.create("user-2", input);
    const id = result.ok ? result.id : "";
    clock = edited;

    expect(await service.update("user-2", id, { ...input, name: "Acme Renamed" })).toEqual({
      ok: true,
    });
    expect((await service.get("user-2", id))?.name).toBe("Acme Renamed");
    expect(await db.collection("customers").findOne({ ownerId: "user-2" })).toMatchObject({
      createdAt: created,
      updatedAt: edited,
    });
  });

  it("treats another user's, unknown and malformed ids as not found", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const result = await service.create("user-3", input);
    const id = result.ok ? result.id : "";

    expect(await service.get("someone-else", id)).toBeNull();
    expect(await service.update("someone-else", id, { ...input, name: "Hijack" })).toEqual({
      ok: false,
      notFound: true,
    });
    expect((await service.get("user-3", id))?.name).toBe("Acme");

    const unknown = "0".repeat(24);
    expect(await service.get("user-3", unknown)).toBeNull();
    expect(await service.update("user-3", unknown, input)).toEqual({ ok: false, notFound: true });
    expect(await service.get("user-3", "not-an-id")).toBeNull();
    expect(await service.update("user-3", "not-an-id", input)).toEqual({
      ok: false,
      notFound: true,
    });
  });

  it("uses the current time by default", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const before = Date.now();
    await service.create("user-4", input);
    const stored = await db.collection("customers").findOne({ ownerId: "user-4" });
    expect(stored?.createdAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  it("reports the created customer as an invoice option", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const result = await service.create("user-5", {
      ...input,
      line2: "Unit 2",
      city: "Singapore",
      postalCode: "018956",
    });
    expect(result).toEqual({
      ok: true,
      id: expect.any(String),
      customer: {
        id: result.ok ? result.id : "",
        name: "Acme",
        currency: "SGD",
        paymentTerms: "14",
        billingAddress: "1 Main St\nUnit 2\nSingapore 018956\nSingapore",
      },
    });
  });

  it("lists only the owner's customers by name, with their defaults", async () => {
    const service = createCustomerService(createCustomerStore(db));
    await service.create("user-6", { ...input, name: "Zed", defaultCurrency: "EUR" });
    await service.create("user-6", { ...input, name: "Abe" });
    await service.create("user-7", { ...input, name: "Other" });

    const list = await service.list("user-6");
    expect(list.map((c) => c.name)).toEqual(["Abe", "Zed"]);
    expect(list[1]).toMatchObject({ currency: "EUR", paymentTerms: "14", billingAddress: "1 Main St\nSingapore" });
    expect(await service.list("nobody")).toEqual([]);
  });
  it("lists summaries for the owner only, with email and default currency", async () => {
    const service = createCustomerService(createCustomerStore(db));
    await service.create("user-8", { ...input, name: "Mine", billingEmail: "mine@acme.test" });
    await service.create("user-9", { ...input, name: "Theirs" });
    expect(await service.listSummaries("user-8")).toEqual([
      { id: expect.any(String), name: "Mine", billingEmail: "mine@acme.test", currency: "SGD" },
    ]);
    expect(await service.listSummaries("nobody")).toEqual([]);
  });
});
