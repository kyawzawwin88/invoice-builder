// @vitest-environment node
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { PLANS } from "./plan";
import { createCustomerService } from "./service";
import { createCustomerStore } from "./store";
import type { TaxIdChecker } from "./tax-id";
import { customerInput as input, startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("customer_tax_id_test");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

const at = new Date("2026-03-04T05:06:07Z");
const valid = { status: "valid", checkedAt: at } as const;
const unverified = { status: "unverified", checkedAt: at } as const;

function setup(results: ReturnType<typeof vi.fn>) {
  return createCustomerService(createCustomerStore(db), () => at, PLANS, results as unknown as TaxIdChecker);
}

describe("customer tax ID validation", () => {
  it("saves the check on create and shows it on the detail", async () => {
    const check = vi.fn().mockResolvedValue(valid);
    const service = setup(check);
    const created = await service.create("tax-1", { ...input, country: "Germany", taxId: "DE1" });
    expect(check).toHaveBeenCalledWith("Germany", "DE1");
    const id = created.ok ? created.id : "";
    expect((await service.getDetail("tax-1", id))?.taxIdCheck).toEqual(valid);
    expect(await db.collection("customers").findOne({ ownerId: "tax-1" })).toMatchObject({ taxIdCheck: valid });
  });

  it("still saves the customer when the check is invalid or unverified", async () => {
    const check = vi
      .fn()
      .mockResolvedValueOnce({ status: "invalid", checkedAt: at })
      .mockResolvedValueOnce(unverified);
    const service = setup(check);
    const first = await service.create("tax-2", { ...input, name: "Bad", billingEmail: "bad@x.test" });
    const second = await service.create("tax-2", { ...input, name: "Down", billingEmail: "down@x.test" });
    expect(first.ok && second.ok).toBe(true);
    expect((await service.getDetail("tax-2", first.ok ? first.id : ""))?.taxIdCheck.status).toBe("invalid");
    expect((await service.getDetail("tax-2", second.ok ? second.id : ""))?.taxIdCheck.status).toBe("unverified");
  });

  it("does not check when validation fails", async () => {
    const check = vi.fn();
    expect((await setup(check).create("tax-3", { ...input, name: "" })).ok).toBe(false);
    expect(check).not.toHaveBeenCalled();
  });

  it("rechecks on update only when the tax ID or country changed, or the last check was unverified", async () => {
    const check = vi.fn().mockResolvedValue(valid);
    const service = setup(check);
    const created = await service.create("tax-4", { ...input, country: "Germany", taxId: "DE1" });
    const id = created.ok ? created.id : "";
    check.mockClear();

    await service.update("tax-4", id, { ...input, country: "Germany", taxId: "DE1", name: "Renamed" });
    expect(check).not.toHaveBeenCalled();

    await service.update("tax-4", id, { ...input, country: "Germany", taxId: "DE2" });
    await service.update("tax-4", id, { ...input, country: "France", taxId: "DE2" });
    expect(check).toHaveBeenCalledTimes(2);

    check.mockClear();
    check.mockResolvedValueOnce(unverified).mockResolvedValueOnce(valid);
    await service.update("tax-4", id, { ...input, country: "France", taxId: "FR3" });
    await service.update("tax-4", id, { ...input, country: "France", taxId: "FR3" });
    expect(check).toHaveBeenCalledTimes(2);
    expect((await service.getDetail("tax-4", id))?.taxIdCheck).toEqual(valid);
  });

  it("returns not found when updating a customer that is missing", async () => {
    const check = vi.fn().mockResolvedValue(valid);
    const missing = "0".repeat(24);
    expect(await setup(check).update("tax-5", missing, input)).toEqual({ ok: false, notFound: true });
  });

  it("reads a customer saved before checks existed as not checked, and never checks by default", async () => {
    const service = createCustomerService(createCustomerStore(db), () => at);
    const created = await service.create("tax-6", { ...input, country: "Germany", taxId: "DE1" });
    expect((await service.getDetail("tax-6", created.ok ? created.id : ""))?.taxIdCheck).toEqual({
      status: "not_checked",
      checkedAt: null,
    });
  });

  it("reads a customer stored without a check as not checked", async () => {
    await db.collection("customers").insertOne({
      ownerId: "tax-7",
      name: "Legacy",
      billingEmail: "legacy@acme.test",
      billingAddress: { line1: "1 Main St", line2: "", city: "", region: "", postalCode: "", country: "Germany" },
      taxId: "DE1",
      defaultCurrency: "EUR",
      defaultPaymentTerms: 30,
      createdAt: at,
      updatedAt: at,
    });
    const service = createCustomerService(createCustomerStore(db), () => at);
    const [option] = await service.list("tax-7");
    expect((await service.getDetail("tax-7", option.id))?.taxIdCheck).toEqual({ status: "not_checked", checkedAt: null });
  });
});
