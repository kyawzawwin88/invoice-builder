// @vitest-environment node
import { MongoClient, ObjectId } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { addMonths, createScheduleStore, periodOf, skipMissed, validateSchedule, type ScheduleInput } from "./schedule";

let server: MongoMemoryServer;
let client: MongoClient;

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  client = await new MongoClient(server.getUri()).connect();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

const valid: ScheduleInput = {
  customerId: "a".repeat(24),
  amountMinor: 5000,
  currency: "USD",
  intervalMonths: 1,
  nextDueAt: new Date("2026-03-15T00:00:00Z"),
};

describe("dates", () => {
  it("names the UTC billing period and adds whole months, clamped to the month end", () => {
    expect(periodOf(new Date("2026-03-31T23:30:00Z"))).toBe("2026-03");
    expect(addMonths(new Date("2026-01-31T00:00:00Z"), 1).toISOString()).toBe("2026-02-28T00:00:00.000Z");
    expect(addMonths(new Date("2026-11-15T00:00:00Z"), 3).toISOString()).toBe("2027-02-15T00:00:00.000Z");
  });
});

describe("skipMissed", () => {
  it("moves to the first due date from today on and keeps the day of the month", () => {
    const now = new Date("2026-05-15T18:00:00Z");
    expect(skipMissed(new Date("2026-03-15T00:00:00Z"), 1, now).toISOString()).toBe("2026-05-15T00:00:00.000Z");
    expect(skipMissed(new Date("2026-01-31T00:00:00Z"), 1, now).toISOString()).toBe("2026-05-31T00:00:00.000Z");
    expect(skipMissed(new Date("2026-08-01T00:00:00Z"), 1, now).toISOString()).toBe("2026-08-01T00:00:00.000Z");
  });
});

describe("validateSchedule", () => {
  it("accepts a well-formed schedule and names the first problem otherwise", () => {
    expect(validateSchedule(valid)).toBeNull();
    expect(validateSchedule({ ...valid, customerId: "nope" })).toMatch(/clients/);
    expect(validateSchedule({ ...valid, amountMinor: 0 })).toMatch(/amount/);
    expect(validateSchedule({ ...valid, amountMinor: 1.5 })).toMatch(/amount/);
    expect(validateSchedule({ ...valid, currency: "usd" })).toMatch(/currency/);
    expect(validateSchedule({ ...valid, intervalMonths: 0 })).toMatch(/interval/);
    expect(validateSchedule({ ...valid, intervalMonths: 13 })).toMatch(/interval/);
    expect(validateSchedule({ ...valid, name: "x".repeat(81) })).toMatch(/80 characters/);
    expect(validateSchedule({ ...valid, nextDueAt: new Date("x") })).toMatch(/date/);
  });
});

describe("schedule store", () => {
  it("lists only the owner's due schedules, oldest first, and advances each once", async () => {
    const store = createScheduleStore(client.db("sched"));
    const later = await store.add("u1", { ...valid, nextDueAt: new Date("2026-03-20T00:00:00Z") });
    const first = await store.add("u1", valid);
    await store.add("u1", { ...valid, nextDueAt: new Date("2026-09-01T00:00:00Z") });
    await store.add("u2", valid);

    const due = await store.due("u1", new Date("2026-04-01T00:00:00Z"));
    expect(due.map((schedule) => schedule.id)).toEqual([first, later]);
    expect(due[0]).toMatchObject({ ownerId: "u1", amountMinor: 5000 });

    expect(await store.advance("u1", due[0])).toBe(true);
    expect(await store.advance("u1", due[0])).toBe(false);
    expect(await store.advance("u2", due[1])).toBe(false);
    const after = await store.due("u1", new Date("2026-04-01T00:00:00Z"));
    expect(after.map((schedule) => schedule.nextDueAt.toISOString())).toEqual(["2026-03-20T00:00:00.000Z"]);
    const moved = await store.due("u1", new Date("2026-04-16T00:00:00Z"));
    expect(moved.map((schedule) => schedule.nextDueAt.toISOString())).toEqual([
      "2026-03-20T00:00:00.000Z",
      "2026-04-15T00:00:00.000Z",
    ]);
  });

  it("names each owner with something due once", async () => {
    const store = createScheduleStore(client.db("sched_owners"));
    await store.add("u1", valid);
    await store.add("u1", { ...valid, nextDueAt: new Date("2026-03-20T00:00:00Z") });
    await store.add("u2", valid);
    await store.add("u3", { ...valid, nextDueAt: new Date("2026-09-01T00:00:00Z") });
    expect((await store.dueOwners(new Date("2026-04-01T00:00:00Z"))).sort()).toEqual(["u1", "u2"]);
  });
});

describe("schedule store edits", () => {
  it("edits a schedule of this owner and customer only, and never its paused state", async () => {
    const store = createScheduleStore(client.db("sched_edit"));
    const id = await store.add("u1", valid);
    const now = new Date("2026-05-20T10:00:00Z");
    const edit = { ...valid, name: "Hosting", amountMinor: 900 };
    expect(await store.update("u2", id, edit)).toBe(false);
    expect(await store.update("u1", id, { ...edit, customerId: "b".repeat(24) })).toBe(false);
    expect(await store.update("u1", id, edit)).toBe(true);
    expect((await store.listForCustomer("u1", valid.customerId))[0]).not.toHaveProperty("pausedAt");

    await store.setPaused("u1", valid.customerId, id, true, now);
    expect(await store.update("u1", id, { ...edit, amountMinor: 700 })).toBe(true);
    const [paused] = await store.listForCustomer("u1", valid.customerId);
    expect(paused).toMatchObject({ name: "Hosting", amountMinor: 700, pausedAt: now, nextDueAt: valid.nextDueAt });
  });

  it("removes a schedule from lists and runs but keeps its record", async () => {
    const db = client.db("sched_remove");
    const store = createScheduleStore(db);
    const id = await store.add("u1", valid);
    const kept = await store.add("u1", valid);
    const now = new Date("2026-05-20T10:00:00Z");
    await store.remove("u2", valid.customerId, id, now);
    expect(await store.listForCustomer("u1", valid.customerId)).toHaveLength(2);
    await store.remove("u1", valid.customerId, id, now);
    expect((await store.listForCustomer("u1", valid.customerId)).map((schedule) => schedule.id)).toEqual([kept]);
    expect((await store.due("u1", now)).map((schedule) => schedule.id)).toEqual([kept]);
    expect(await store.update("u1", id, valid)).toBe(false);
    expect(await store.setPaused("u1", valid.customerId, id, true, now)).toBe(false);
    expect(await db.collection("recurring_schedules").countDocuments({ removedAt: now })).toBe(1);
  });
});

const now = new Date("2026-05-20T10:00:00Z");
const later = new Date("2026-07-01T10:00:00Z");

async function setUp(name: string, nextDueAt = valid.nextDueAt) {
  const db = client.db(name);
  const collection = db.collection("recurring_schedules");
  const store = createScheduleStore({ collection: () => collection } as unknown as typeof db);
  const id = await store.add("u1", { ...valid, name: "Hosting", nextDueAt });
  const record = () => collection.findOne({ _id: new ObjectId(id) });
  const set = (paused: boolean, at = now) => store.setPaused("u1", valid.customerId, id, paused, at);
  return { store, collection, id, record, set };
}

describe("pausing and resuming", () => {
  it("changes only the paused state, and a repeated request changes nothing", async () => {
    const { store, record, set } = await setUp("sched_pause");
    const before = await record();
    expect(await set(false)).toBe(true);
    expect(await record()).toEqual(before);
    expect(await set(true)).toBe(true);
    expect(await record()).toEqual({ ...before, pausedAt: now });
    expect(await set(true, later)).toBe(true);
    expect(await record()).toEqual({ ...before, pausedAt: now });
    expect(await store.due("u1", later)).toEqual([]);
    expect(await store.dueOwners(later)).toEqual([]);
  });

  it("resumes past the missed periods once", async () => {
    const { record, set } = await setUp("sched_missed");
    await set(true);
    expect(await set(false)).toBe(true);
    expect(await record()).toMatchObject({ pausedAt: null, nextDueAt: new Date("2026-06-15T00:00:00Z") });
    expect(await set(false, later)).toBe(true);
    expect(await record()).toMatchObject({ nextDueAt: new Date("2026-06-15T00:00:00Z") });
  });

  it.each(["2026-05-20", "2026-08-01"])("keeps a due date of %s, today or later, on resume", async (day) => {
    const nextDueAt = new Date(`${day}T00:00:00Z`);
    const { record, set } = await setUp(`sched_keep_${day}`, nextDueAt);
    await set(true);
    await set(false);
    expect(await record()).toMatchObject({ pausedAt: null, nextDueAt });
  });

  it("leaves another owner's, another customer's and an unknown schedule alone", async () => {
    const { store, id, record } = await setUp("sched_scope");
    const before = await record();
    expect(await store.setPaused("u2", valid.customerId, id, true, now)).toBe(false);
    expect(await store.setPaused("u1", "b".repeat(24), id, true, now)).toBe(false);
    expect(await store.setPaused("u1", valid.customerId, new ObjectId().toHexString(), true, now)).toBe(false);
    expect(await record()).toEqual(before);
  });

  it("reads again when the schedule changed between its read and its write", async () => {
    const { collection, record, set } = await setUp("sched_race");
    await set(true);
    const read = collection.findOne.bind(collection);
    const spy = vi.spyOn(collection, "findOne").mockImplementationOnce(async (filter) => {
      const seen = await read(filter!);
      await collection.updateOne(filter!, { $set: { intervalMonths: 3 } });
      return seen;
    });
    expect(await set(false)).toBe(true);
    spy.mockRestore();
    expect(await record()).toMatchObject({ pausedAt: null, intervalMonths: 3, nextDueAt: new Date("2026-06-15T00:00:00Z") });
  });
});
