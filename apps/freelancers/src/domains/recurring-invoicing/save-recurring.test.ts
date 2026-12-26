// @vitest-environment node
import { createPaymentsRuntime, localCharges } from "@invoice-builder/nextjs-payments";
import { MongoClient, ObjectId } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createRecurringService, GONE } from "./runtime";
import { saveRecurring } from "./save-recurring";
import { toScheduleItem } from "./schedule-form";
import { templateForm, TEMPLATE_FIELDS, TEMPLATE_ROWS } from "./template-test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let env: Record<string, string>;
const OWNER = "u1";
const CUSTOMER = "b".repeat(24);
const now = () => new Date("2026-03-20T00:00:00Z");
const owns = async (ownerId: string, customerId: string) => ownerId === OWNER && customerId === CUSTOMER;
const service = () => createRecurringService(env, now, owns);
const save = (data: FormData, owner = OWNER, customer = CUSTOMER) => saveRecurring(service(), owner, customer, data, { language: "en", term: "client" });
const collection = () => client.db("save_freelancers").collection("recurring_schedules");
const list = () => service().listSchedules(OWNER, CUSTOMER);

/** A record as stored before templates existed. */
async function addPlain(customerId = CUSTOMER) {
  const { insertedId } = await collection().insertOne({
    ownerId: OWNER,
    customerId,
    amountMinor: 4200,
    currency: "USD",
    intervalMonths: 1,
    nextDueAt: new Date("2026-03-15T00:00:00Z"),
  });
  return insertedId.toHexString();
}

const plainForm = (id: string, fields: Record<string, string> = {}) => {
  const data = new FormData();
  const all = { scheduleId: id, name: "Hosting", amount: "50.00", currency: "USD", intervalMonths: "1", nextDue: "2026-04-15" };
  for (const [name, value] of Object.entries({ ...all, ...fields })) {
    data.set(name, value);
  }
  return data;
};

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  env = { MONGODB_URI: server.getUri(), MONGODB_DB: "save" };
  client = await new MongoClient(server.getUri()).connect();
});

beforeEach(async () => {
  await collection().deleteMany({});
});

afterAll(async () => {
  await createPaymentsRuntime("freelancers").closePaymentsRuntime();
  const holder = globalThis as unknown as Record<symbol, Promise<MongoClient> | undefined>;
  await (await holder[Symbol.for("invoice-builder.freelancers.recurring.runtime")])?.close();
  await client.close();
  await server.stop();
});

describe("saving a series template", () => {
  it("reads every value back exactly", async () => {
    expect(await save(templateForm())).toMatchObject({ saved: true });
    const [item] = (await list()).map((schedule) => toScheduleItem(schedule, now(), "en"));
    const { name, intervalMonths, nextDue, ...fields } = TEMPLATE_FIELDS;
    expect(item.values).toMatchObject({ name, intervalMonths, nextDue, currency: "USD", amount: "86.14" });
    expect(item.template).toEqual({ fields: { ...fields, customerId: CUSTOMER }, lineItems: TEMPLATE_ROWS });
  });

  it("edits the same series, writing the amount with the defaults", async () => {
    await save(templateForm());
    const [{ id }] = await list();
    const rows = [{ description: "Design", quantity: "1", unitPrice: "100" }];
    const edit = templateForm({ scheduleId: id, name: "New", intervalMonths: "3", taxRate: "" }, rows);
    expect(await save(edit)).toMatchObject({ saved: true });
    const saved = await list();
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      id,
      name: "New",
      intervalMonths: 3,
      amountMinor: 10000,
      defaults: { taxRate: null, lineItems: [{ description: "Design", quantity: 1, unitPrice: 100 }] },
    });
  });

  it("keeps a series paused when its form was opened before the pause", async () => {
    await save(templateForm());
    const [{ id }] = await list();
    await service().setSchedulePaused(OWNER, CUSTOMER, id, true);
    expect(await save(templateForm({ scheduleId: id, name: "New", status: "active" }))).toMatchObject({ saved: true });
    expect((await list())[0]).toMatchObject({ name: "New", pausedAt: now() });
  });

  it("saves nothing when anything is invalid", async () => {
    expect(await save(templateForm({ nextDue: "2026-02-31", taxRate: "x" }))).toMatchObject({
      errors: { nextDue: expect.any(String), taxRate: expect.any(String) },
    });
    expect(await list()).toEqual([]);
    await save(templateForm());
    const before = await list();
    expect(await save(templateForm({ scheduleId: before[0].id }, []))).toMatchObject({ errors: { lineItems: expect.any(String) } });
    expect(await list()).toEqual(before);
  });

  it("charges the computed amount once per period", async () => {
    const rows = [{ description: "Work", quantity: "1", unitPrice: "1000" }];
    await save(templateForm({ currency: "JPY", taxRate: "10" }, rows));
    const [{ id }] = await list();
    const payments = await createPaymentsRuntime("freelancers", async () => true).getPaymentsService(env);
    await payments.enable(OWNER, CUSTOMER, { setupToken: "tok_visa", consent: "on" });
    expect(await service().runDue(OWNER)).toMatchObject({ succeeded: 1 });
    expect(await service().runDue(OWNER)).toMatchObject({ succeeded: 0 });
    const mine = localCharges().filter((charge) => charge.idempotencyKey.startsWith(id));
    expect(mine).toMatchObject([{ amountMinor: 1100, currency: "JPY", idempotencyKey: `${id}:2026-03` }]);
  });
});

describe("another owner", () => {
  it("can neither read nor change a customer's series", async () => {
    await save(templateForm());
    const before = await list();
    const [{ id }] = before;
    expect(await save(templateForm(), "u2")).toMatchObject({ error: "Choose one of your clients" });
    expect(await save(templateForm(), OWNER, "c".repeat(24))).toMatchObject({ error: "Choose one of your clients" });
    for (const [owner, customer] of [["u2", CUSTOMER], [OWNER, "c".repeat(24)]]) {
      expect(await save(templateForm({ scheduleId: id, name: "Stolen" }), owner, customer)).toMatchObject({ error: GONE });
      expect(await service().getSchedule(owner, customer, id)).toBeUndefined();
      expect(await service().listSchedules(owner, customer)).toEqual([]);
      await service().removeSchedule(owner, customer, id);
    }
    expect(await service().getSchedule(OWNER, CUSTOMER, "not-an-id")).toBeUndefined();
    expect(await save(templateForm({ scheduleId: new ObjectId().toHexString() }))).toMatchObject({ error: GONE });
    expect(await list()).toEqual(before);
  });
});

describe("the stored record decides the kind", () => {
  it("never takes a typed amount for a template", async () => {
    await save(templateForm());
    const before = await list();
    const [{ id }] = before;
    expect(await save(plainForm(id, { amount: "1.00" }))).toMatchObject({ errors: { lineItems: expect.any(String) } });
    expect(await list()).toEqual(before);
    await save(templateForm({ scheduleId: id, amount: "1.00" }));
    expect((await list())[0].amountMinor).toBe(8614);
  });

  it("never gives a plain schedule defaults or a computed amount", async () => {
    const id = await addPlain();
    expect(await save(templateForm({ scheduleId: id }))).toMatchObject({ error: expect.stringMatching(/amount/) });
    expect(await save(templateForm({ scheduleId: id, amount: "50.00" }))).toMatchObject({ saved: true });
    const [saved] = await list();
    expect(saved.amountMinor).toBe(5000);
    expect(saved).not.toHaveProperty("defaults");
  });
});

describe("an edit of the other kind", () => {
  const edit = {
    customerId: CUSTOMER,
    amountMinor: 100,
    currency: "USD",
    intervalMonths: 2,
    nextDueAt: new Date("2026-05-01T00:00:00Z"),
  };
  const record = (id: string) => collection().findOne({ _id: new ObjectId(id) });

  it("without defaults changes nothing on a template", async () => {
    await save(templateForm());
    const [{ id }] = await list();
    const before = await record(id);
    expect(await service().updateSchedule(OWNER, id, edit)).toEqual({ ok: false, error: GONE });
    expect(await record(id)).toEqual(before);
  });

  it("with defaults changes nothing on a schedule without them", async () => {
    await save(templateForm());
    const [{ defaults }] = await list();
    const id = await addPlain();
    const before = await record(id);
    expect(await service().updateSchedule(OWNER, id, { ...edit, defaults })).toEqual({ ok: false, error: GONE });
    expect(await record(id)).toEqual(before);
  });
});

describe("schedules stored without defaults", () => {
  it("lists, edits, charges, pauses, resumes and removes as before", async () => {
    const customer = "d".repeat(24);
    const id = await addPlain(customer);
    const mine = () => service().listSchedules(OWNER, customer);
    const edit = (fields: Record<string, string>) => save(plainForm(id, fields), OWNER, customer);
    expect((await mine()).map((schedule) => toScheduleItem(schedule, now(), "en"))).toEqual([
      {
        id,
        title: "Recurring invoice",
        summary: "USD 42.00 · Every month · Due now",
        paused: false,
        values: { name: "", amount: "42.00", currency: "USD", intervalMonths: "1", nextDue: "2026-03-15" },
      },
    ]);
    const payments = await createPaymentsRuntime("freelancers", async () => true).getPaymentsService(env);
    await payments.enable(OWNER, customer, { setupToken: "tok_visa", consent: "on" });
    await service().runDue(OWNER);
    expect(localCharges().filter((charge) => charge.idempotencyKey.startsWith(id))).toMatchObject([{ amountMinor: 4200 }]);
    expect((await mine())[0].nextDueAt).toEqual(new Date("2026-04-15T00:00:00Z"));

    const pause = (paused: boolean) => service().setSchedulePaused(OWNER, customer, id, paused);
    await pause(true);
    expect(await edit({ nextDue: "2026-01-15" })).toMatchObject({ saved: true });
    expect((await mine())[0]).toMatchObject({ pausedAt: now(), nextDueAt: new Date("2026-01-15T00:00:00Z") });
    await pause(false);
    expect((await mine())[0]).toMatchObject({ pausedAt: null, nextDueAt: new Date("2026-04-15T00:00:00Z"), amountMinor: 5000 });
    expect((await mine())[0]).not.toHaveProperty("defaults");
    await service().removeSchedule(OWNER, customer, id);
    expect(await mine()).toEqual([]);
  });
});
