// @vitest-environment node
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { addMonths, createScheduleStore, periodOf, validateSchedule, type ScheduleInput } from "./schedule";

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

describe("validateSchedule", () => {
  it("accepts a well-formed schedule and names the first problem otherwise", () => {
    expect(validateSchedule(valid)).toBeNull();
    expect(validateSchedule({ ...valid, customerId: "nope" })).toMatch(/customers/);
    expect(validateSchedule({ ...valid, amountMinor: 0 })).toMatch(/amount/);
    expect(validateSchedule({ ...valid, amountMinor: 1.5 })).toMatch(/amount/);
    expect(validateSchedule({ ...valid, currency: "usd" })).toMatch(/currency/);
    expect(validateSchedule({ ...valid, intervalMonths: 0 })).toMatch(/interval/);
    expect(validateSchedule({ ...valid, intervalMonths: 13 })).toMatch(/interval/);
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
