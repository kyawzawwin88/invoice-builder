// @vitest-environment node
import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import type { ListSelectable } from "./record-selection";
import { createInvoiceService } from "./service";
import { createInvoiceStore } from "./store";
import { startMongo } from "./test-support";

const DRAFT = {
  sellerName: "",
  sellerBillingAddress: "",
  customerId: "c1",
  currency: "USD",
  paymentTerms: "30",
  billingAddress: "x",
  taxRate: "",
  language: "",
  reminderSchedule: "",
};
const list: ListSelectable = async () => new Map([["c1", [{ id: "a", label: "A", detail: "" }]]]);
let server: MongoMemoryServer;
let client: MongoClient;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

const serviceWith = (owns: boolean) =>
  createInvoiceService(createInvoiceStore(client.db("selection")), async () => owns, undefined, list);

describe("invoice service record selection", () => {
  it("stores the checked ids and refuses any other without saving", async () => {
    const service = serviceWith(true);
    const created = await service.create("u", DRAFT, [], ["a", "a"]);
    const id = created.ok ? created.id : "";
    expect(await service.selectedRecordIds("u", id)).toEqual(["a"]);
    const refused = { ok: false, errors: {}, lineItemErrors: {}, invalidRecordIds: ["b"] };
    await expect(service.create("u", DRAFT, [], ["b"])).resolves.toEqual(refused);
    await expect(service.update("u", id, DRAFT, [], ["b"])).resolves.toEqual(refused);
    expect(await service.count("u")).toBe(1);
    await expect(service.update("u", id, DRAFT)).resolves.toEqual({ ok: true });
    expect(await service.selectedRecordIds("u", id)).toEqual([]);
    expect(await service.selectedRecordIds("other", id)).toEqual([]);
  });

  it("still refuses a customer the owner does not have", async () => {
    await expect(serviceWith(false).create("u", DRAFT, [], ["a"])).resolves.toMatchObject({
      errors: { customerId: "Choose one of your customers" },
    });
  });
});
