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
      { id: expect.any(String), name: "Mine", billingEmail: "mine@acme.test", currency: "SGD", archived: false },
    ]);
    expect(await service.listSummaries("nobody")).toEqual([]);
  });

  describe("archiving", () => {
    const ids = async (service: ReturnType<typeof createCustomerService>, owner: string) => {
      const a = await service.create(owner, { ...input, name: "Active" });
      const b = await service.create(owner, {
        ...input,
        name: "Retired",
        billingEmail: "retired@acme.test",
      });
      return { active: a.ok ? a.id : "", retired: b.ok ? b.id : "" };
    };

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
      expect(await service.unarchive("user-a1", retired)).toBe(true);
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
        expect(await service.unarchive("intruder", id)).toBe(false);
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

  describe("duplicate warnings", () => {
    const owner = "dup-owner";
    const other = { ...input, name: "Other", billingEmail: "other@acme.test" };

    it("blocks a create whose name matches, ignoring case and padding, until confirmed", async () => {
      const service = createCustomerService(createCustomerStore(db));
      await service.create(owner, input);
      const second = { ...other, name: "  ACME " };
      expect(await service.create(owner, second)).toEqual({
        ok: false,
        warnings: { name: 'A customer named "Acme" already exists' },
      });
      expect(await service.listSummaries(owner)).toHaveLength(1);
      expect((await service.create(owner, second, true)).ok).toBe(true);
      expect(await service.listSummaries(owner)).toHaveLength(2);
    });

    it("warns on a matching billing email", async () => {
      const service = createCustomerService(createCustomerStore(db));
      await service.create("dup-email", input);
      expect(
        await service.create("dup-email", { ...other, billingEmail: "BILLING@acme.test" }),
      ).toEqual({
        ok: false,
        warnings: { billingEmail: "A customer with billing email billing@acme.test already exists" },
      });
    });

    it("lets invalid input fail validation before any duplicate check", async () => {
      const service = createCustomerService(createCustomerStore(db));
      await service.create("dup-invalid", input);
      expect(await service.create("dup-invalid", { ...input, billingEmail: "nope" })).toEqual({
        ok: false,
        errors: { billingEmail: "Enter a valid email address" },
      });
    });

    it("only looks at the same owner's customers", async () => {
      const service = createCustomerService(createCustomerStore(db));
      await service.create("dup-a", input);
      expect((await service.create("dup-b", input)).ok).toBe(true);
    });

    it("counts archived customers and flags them", async () => {
      const service = createCustomerService(createCustomerStore(db));
      const first = await service.create("dup-arch", input);
      await service.archive("dup-arch", first.ok ? first.id : "");
      expect(await service.create("dup-arch", { ...other, name: "Acme" })).toEqual({
        ok: false,
        warnings: { name: 'A customer named "Acme" already exists (archived)' },
      });
    });

    it("on edit ignores the customer itself but warns about another", async () => {
      const service = createCustomerService(createCustomerStore(db));
      const a = await service.create("dup-edit", input);
      const b = await service.create("dup-edit", other);
      const idA = a.ok ? a.id : "";
      const idB = b.ok ? b.id : "";
      expect(await service.update("dup-edit", idA, { ...input, taxId: "T-2" })).toEqual({ ok: true });
      expect(await service.update("dup-edit", idB, { ...other, name: "acme" })).toEqual({
        ok: false,
        warnings: { name: 'A customer named "Acme" already exists' },
      });
      expect(await service.get("dup-edit", idB)).toMatchObject({ name: "Other" });
      expect(await service.update("dup-edit", idB, { ...other, name: "acme" }, true)).toEqual({
        ok: true,
      });
      expect(await service.get("dup-edit", idB)).toMatchObject({ name: "acme" });
    });

    it("reports not found rather than warnings for an id the owner does not have", async () => {
      const service = createCustomerService(createCustomerStore(db));
      await service.create("dup-nf", input);
      expect(await service.update("dup-nf", "0".repeat(24), input)).toEqual({
        ok: false,
        notFound: true,
      });
    });
  });
});
