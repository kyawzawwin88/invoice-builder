// @vitest-environment node
import { createRecordsRuntime, type RecordService, type RecordValues } from "@invoice-builder/nextjs-customer-records";
import { MongoMemoryServer } from "mongodb-memory-server";
import { BILLING_ITEM } from "./billing-item";
import { RECORD_KINDS } from "./record-kinds";

const owns = async (ownerId: string, customerId: string) => ownerId === "u1" && customerId.startsWith("c");
const runtime = createRecordsRuntime("subcontractors", RECORD_KINDS, owns);
const contract = { title: "MSA", reference: "C-1", startDate: "2026-01-01", endDate: "", value: "9000" };
let server: MongoMemoryServer;
let service: RecordService;
let customers = 0;

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  service = await runtime.getRecordService({ MONGODB_URI: server.getUri() });
});

afterAll(async () => {
  await runtime.closeRecordsRuntime();
  await server.stop();
});

/** A new customer of `u1` with one contract, and the values of a valid billing item on it. */
async function setUp() {
  const customer = `c${++customers}`;
  await service.save("u1", customer, "contract", null, contract);
  const contractId = (await service.list("u1", customer))!.contract[0].id;
  const item: RecordValues = { name: "Footings", contract: contractId, amount: "1200.50", progress: "40" };
  const save = (values: RecordValues, id: string | null = null) => service.save("u1", customer, "billing-item", id, values);
  const items = async () => (await service.list("u1", customer))!["billing-item"];
  return { customer, contractId, item, save, items };
}

describe("BILLING_ITEM", () => {
  it("is kept with contracts and projects and titled by its name", () => {
    expect(RECORD_KINDS.map(({ kind }) => kind)).toEqual(["contract", "project", "billing-item"]);
    expect(BILLING_ITEM.fields.map(({ name }) => name)).toEqual(["name", "contract", "amount", "progress"]);
  });

  it("saves a valid item that is still there when read again", async () => {
    const { item, save, items } = await setUp();
    await expect(save(item)).resolves.toEqual({ ok: true });
    expect((await items()).map(({ values }) => values)).toEqual([item]);
  });

  it.each(["0", "100", "33.33"])("saves progress %s", async (progress) => {
    const { item, save, items } = await setUp();
    await expect(save({ ...item, progress })).resolves.toEqual({ ok: true });
    expect((await items())[0].values.progress).toBe(progress);
  });

  const percent = "Progress (%) must be from 0 to 100 with at most 2 decimals";
  it.each([
    [{ name: "" }, "Name is required"],
    [{ contract: "" }, "Contract is required"],
    [{ amount: "" }, "Contract amount is required"],
    [{ progress: "" }, "Progress (%) is required"],
    [{ amount: "12.345" }, "Contract amount must be an amount such as 42.00"],
    [{ amount: "-5" }, "Contract amount must be an amount such as 42.00"],
    [{ progress: "-1" }, percent],
    [{ progress: "100.01" }, percent],
    [{ progress: "101" }, percent],
    [{ progress: "1.234" }, percent],
    [{ progress: "half" }, percent],
    [{ contract: "0123456789abcdef01234567" }, "Choose one of this customer's contracts"],
  ])("saves nothing for %j", async (change, error) => {
    const { item, save, items } = await setUp();
    await expect(save({ ...item, ...change })).resolves.toEqual({ ok: false, error, problem: expect.any(Object) });
    expect(await items()).toEqual([]);
  });
});

describe("BILLING_ITEM changes", () => {
  it("refuses a contract of another customer", async () => {
    const other = await setUp();
    const { item, save, items } = await setUp();
    await expect(save({ ...item, contract: other.contractId })).resolves.toMatchObject({ ok: false });
    expect(await items()).toEqual([]);
  });

  it("replaces the progress of one item and removes only that item", async () => {
    const { customer, item, save, items } = await setUp();
    await save(item);
    await save({ ...item, name: "Framing" });
    const [first, second] = await items();
    await expect(save({ ...item, progress: "75.5" }, first.id)).resolves.toEqual({ ok: true });
    expect((await items()).map(({ values }) => values.progress)).toEqual(["75.5", "40"]);
    await expect(service.remove("u1", customer, "billing-item", first.id)).resolves.toBe(true);
    expect((await items()).map(({ id }) => id)).toEqual([second.id]);
  });

  it("keeps the items of a removed contract and asks for a contract at the next save", async () => {
    const { customer, contractId, item, save, items } = await setUp();
    await save(item);
    await service.remove("u1", customer, "contract", contractId);
    const [kept] = await items();
    expect(kept.values).toEqual({ ...item, contract: "" });
    await expect(save(kept.values, kept.id)).resolves.toEqual({ ok: false, error: "Contract is required", problem: expect.any(Object) });
  });
});

describe("BILLING_ITEM isolation", () => {
  it("reads and changes nothing for another user", async () => {
    const { customer, item, save, items } = await setUp();
    await save(item);
    const [kept] = await items();
    await expect(service.list("u2", customer)).resolves.toBeNull();
    await expect(service.save("u2", customer, "billing-item", kept.id, { ...item, progress: "90" })).resolves.toMatchObject({ ok: false });
    await expect(service.remove("u2", customer, "billing-item", kept.id)).resolves.toBe(false);
    expect(await items()).toEqual([kept]);
  });

  it("changes nothing through another customer or a customer the user does not own", async () => {
    const mine = await setUp();
    await mine.save(mine.item);
    const [kept] = await mine.items();
    const other = await setUp();
    await expect(other.save({ ...other.item, progress: "90" }, kept.id)).resolves.toEqual({ ok: false, error: "That billing item no longer exists", problem: expect.any(Object) });
    await expect(service.remove("u1", other.customer, "billing-item", kept.id)).resolves.toBe(false);
    await expect(service.list("u1", "x1")).resolves.toBeNull();
    await expect(service.save("u1", "x1", "billing-item", null, mine.item)).resolves.toMatchObject({ ok: false });
    expect(await mine.items()).toEqual([kept]);
  });
});
