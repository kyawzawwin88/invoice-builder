// @vitest-environment node
import { createRecordsRuntime, type RecordKind } from "@invoice-builder/nextjs-customer-records";
import { createInvoiceRuntime } from "@invoice-builder/nextjs-invoice";
import { MongoMemoryServer } from "mongodb-memory-server";
import { selectableRecords, selectionProps, type RecordSelection } from "./record-selection";

const APP_ID = "selection-test";
const WORK: RecordKind = {
  kind: "work",
  title: "Work",
  noun: "work",
  fields: [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "status", label: "Status", type: "select", required: true, options: ["Open", "Done"] },
  ],
};
const SELECTION: RecordSelection = {
  kind: WORK.kind,
  match: { field: "status", value: "Done" },
  describe: ({ name }) => ({ label: name, detail: "d" }),
  title: "t",
  noCustomerText: "n",
  emptyText: "e",
  staleText: "s",
  invalidText: "i",
  unavailableText: "u",
};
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

const owns = async () => true;
const records = createRecordsRuntime(APP_ID, [WORK], owns);
const list = selectableRecords(APP_ID, SELECTION, owns);
const invoices = createInvoiceRuntime(APP_ID, owns, list);
let server: MongoMemoryServer;
const ids: Record<"done" | "open" | "otherCustomer" | "otherOwner", string> = { done: "", open: "", otherCustomer: "", otherOwner: "" };

async function add(owner: string, customerId: string, status: string) {
  const service = await records.getRecordService();
  await service.save(owner, customerId, WORK.kind, null, { name: `${owner}-${customerId}-${status}`, status });
  return (await service.list(owner, customerId))!.work.at(-1)!.id;
}

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  vi.stubEnv("MONGODB_URI", server.getUri());
  ids.done = await add("u1", "c1", "Done");
  ids.open = await add("u1", "c1", "Open");
  ids.otherCustomer = await add("u1", "c2", "Done");
  ids.otherOwner = await add("u2", "c1", "Done");
});

afterAll(async () => {
  await records.closeRecordsRuntime();
  await invoices.closeInvoiceRuntime();
  await server.stop();
  vi.unstubAllEnvs();
});

const REFUSED: [string, () => string][] = [
  ["wrong status", () => ids.open],
  ["wrong customer", () => ids.otherCustomer],
  ["wrong owner", () => ids.otherOwner],
  ["unknown id", () => "0".repeat(24)],
  ["malformed id", () => "{$ne:null}"],
];

describe("server check of the selection", () => {
  it.each(REFUSED)("saves nothing on create or update for a %s", async (_case, bad) => {
    const service = await invoices.getInvoiceService();
    const created = await service.create("u1", DRAFT, [], [ids.done]);
    const id = created.ok ? created.id : "";
    const before = await service.count("u1");
    const refused = { ok: false, errors: {}, lineItemErrors: {}, invalidRecordIds: [bad()] };

    await expect(service.create("u1", DRAFT, [], [ids.done, bad()])).resolves.toEqual(refused);
    await expect(service.update("u1", id, { ...DRAFT, billingAddress: "changed" }, [], [bad()])).resolves.toEqual(refused);

    expect(await service.count("u1")).toBe(before);
    expect((await service.get("u1", id))!.billingAddress).toBe("x");
    expect(await service.selectedRecordIds("u1", id)).toEqual([ids.done]);
  });

  it("reports field errors together with a refused id", async () => {
    const service = await invoices.getInvoiceService();
    await expect(service.create("u1", { ...DRAFT, billingAddress: "" }, [], [ids.open])).resolves.toMatchObject({
      errors: { billingAddress: "Billing address is required" },
      invalidRecordIds: [ids.open],
    });
  });

  it("stores ids without duplicates, an empty list when cleared, and reads nothing for another owner", async () => {
    const service = await invoices.getInvoiceService();
    const created = await service.create("u1", DRAFT, [], [ids.done, ids.done]);
    const id = created.ok ? created.id : "";
    expect(await service.selectedRecordIds("u1", id)).toEqual([ids.done]);
    expect(await service.selectedRecordIds("u2", id)).toEqual([]);
    await expect(service.update("u1", id, DRAFT, [], [])).resolves.toEqual({ ok: true });
    expect(await service.selectedRecordIds("u1", id)).toEqual([]);
  });
});

describe("an app without a selection", () => {
  it("stores no ids, accepts none, and still saves and reads drafts", async () => {
    const plain = createInvoiceRuntime(APP_ID, owns);
    const service = await plain.getInvoiceService();
    await expect(service.create("u1", DRAFT, [], [ids.done])).resolves.toMatchObject({ invalidRecordIds: [ids.done] });
    const created = await service.create("u1", DRAFT);
    const id = created.ok ? created.id : "";
    expect(await service.selectedRecordIds("u1", id)).toEqual([]);
    await expect(selectionProps(undefined, undefined, "u1", [], [])).resolves.toBeUndefined();
  });
});

describe("selectionProps", () => {
  it("groups the owner's selectable records by customer and sends only what an option shows", async () => {
    const props = await selectionProps(SELECTION, list, "u1", [{ id: "c1" }, { id: "c2" }, { id: "c3" }], ["x"]);
    expect(props).toEqual({
      title: "t",
      noCustomerText: "n",
      emptyText: "e",
      staleText: "s",
      invalidText: "i",
      unavailableText: "u",
      initial: ["x"],
      options: {
        c1: [{ id: ids.done, label: "u1-c1-Done", detail: "d" }],
        c2: [{ id: ids.otherCustomer, label: "u1-c2-Done", detail: "d" }],
      },
    });
  });

  it("lists several records of one customer", async () => {
    const second = await add("u1", "c4", "Done");
    const third = await add("u1", "c4", "Done");
    expect((await list("u1", ["c4"])).get("c4")!.map(({ id }) => id)).toEqual([second, third]);
  });
});
