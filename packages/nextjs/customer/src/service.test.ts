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
    expect(result).toEqual({ ok: false, errors: { name: { key: "nameRequired" } } });
    expect(await db.collection("customers").countDocuments()).toBe(before);
    expect(await service.update("user-1", "x", { ...input, name: "" })).toEqual({
      ok: false,
      errors: { name: { key: "nameRequired" } },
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
});

describe("customer service access and options", () => {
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
        taxRate: "8",
        language: "en",
        reminderSchedule: "after-3",
        billingAddress: "1 Main St\nUnit 2\nSingapore 018956\nSingapore",
      },
    });
  });
});

describe("customer service lists", () => {
  it("lists only the owner's customers by name, with their defaults", async () => {
    const service = createCustomerService(createCustomerStore(db));
    await service.create("user-6", { ...input, name: "Zed", defaultCurrency: "EUR" });
    await service.create("user-6", { ...input, name: "Abe", billingEmail: "abe@acme.test" });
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
      {
        id: expect.any(String),
        name: "Mine",
        billingEmail: "mine@acme.test",
        currency: "SGD",
        archived: false,
        tags: [],
        taxId: "GST-1",
        address: "1 Main St\nSingapore",
        createdAt: expect.any(Date),
      },
    ]);
    expect(await service.listSummaries("nobody")).toEqual([]);
  });
  it("exposes the tax rate, language and reminder schedule as invoice defaults", async () => {
    const service = createCustomerService(createCustomerStore(db));
    await service.create("user-10", { ...input, name: "Rated", defaultTaxRate: "12.5" });
    const [option] = await service.list("user-10");
    expect(option).toMatchObject({ taxRate: "12.5", language: "en", reminderSchedule: "after-3" });
  });
});

describe("customer service defaults", () => {
  it("reads customers saved before these defaults existed as having none", async () => {
    const service = createCustomerService(createCustomerStore(db));
    await db.collection("customers").insertOne({
      ownerId: "user-11",
      name: "Legacy",
      billingEmail: "legacy@acme.test",
      billingAddress: { line1: "1 Main St", line2: "", city: "", region: "", postalCode: "", country: "SG" },
      taxId: "",
      defaultCurrency: "SGD",
      defaultPaymentTerms: 30,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const [option] = await service.list("user-11");
    expect(option).toMatchObject({ taxRate: "", language: "", reminderSchedule: "" });
    expect(await service.get("user-11", option.id)).toMatchObject({
      defaultTaxRate: "",
      defaultLanguage: "",
      defaultReminderSchedule: "",
    });
  });

  it("changes and clears the defaults on update", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const created = await service.create("user-12", input);
    const id = created.ok ? created.id : "";
    expect(await service.update("user-12", id, { ...input, defaultTaxRate: "0", defaultReminderSchedule: "none" })).toEqual({ ok: true });
    expect(await service.get("user-12", id)).toMatchObject({
      defaultTaxRate: "0",
      defaultReminderSchedule: "none",
    });
    await service.update("user-12", id, {
      ...input,
      defaultTaxRate: "",
      defaultLanguage: "",
      defaultReminderSchedule: "",
    });
    expect(await service.get("user-12", id)).toMatchObject({
      defaultTaxRate: "",
      defaultLanguage: "",
      defaultReminderSchedule: "",
    });
  });
});
