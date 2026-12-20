// @vitest-environment node
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createPaymentsRuntime, localCharges } from "@invoice-builder/nextjs-payments";
import { createRecurringService } from "./runtime";

let server: MongoMemoryServer;
let env: Record<string, string>;
const OWNER = "u1";
const CUSTOMER = "b".repeat(24);
const now = () => new Date("2026-03-20T00:00:00Z");
const schedule = {
  customerId: CUSTOMER,
  amountMinor: 4200,
  currency: "USD",
  intervalMonths: 1,
  nextDueAt: new Date("2026-03-15T00:00:00Z"),
};

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  env = { MONGODB_URI: server.getUri(), MONGODB_DB: "rec" };
});

afterAll(async () => {
  await createPaymentsRuntime("freelancers").closePaymentsRuntime();
  const holder = globalThis as unknown as Record<symbol, Promise<MongoClient> | undefined>;
  await (await holder[Symbol.for("invoice-builder.freelancers.recurring.runtime")])?.close();
  await server.stop();
});

describe("recurring service", () => {
  it("fails without a database and rejects a bad schedule before touching it", async () => {
    const bare = createRecurringService({}, now);
    expect(await bare.addSchedule(OWNER, { ...schedule, amountMinor: 0 })).toEqual({
      ok: false,
      error: expect.stringMatching(/amount/),
    });
    await expect(bare.addSchedule(OWNER, schedule)).rejects.toThrow("MONGODB_URI");
    await expect(bare.addSchedule(OWNER, schedule)).rejects.toThrow("MONGODB_URI");
  });

  it("charges a due schedule once for an autopay customer, however often it is run", async () => {
    const service = createRecurringService(env, now);
    const added = await service.addSchedule(OWNER, schedule);
    expect(added).toEqual({ ok: true, id: expect.any(String) });
    const payments = await createPaymentsRuntime("freelancers", async () => true).getPaymentsService(env);

    // Autopay not yet on: nothing is charged and the schedule stays due.
    expect(await service.runDue(OWNER)).toEqual({ succeeded: 0, failed: 0, skipped: 1, pending: 0 });
    expect(localCharges()).toHaveLength(0);

    await payments.enable(OWNER, CUSTOMER, { setupToken: "tok_visa", consent: "on" });
    expect(await service.runDue(OWNER)).toEqual({ succeeded: 1, failed: 0, skipped: 0, pending: 0 });
    expect(await service.runDue(OWNER)).toEqual({ succeeded: 0, failed: 0, skipped: 0, pending: 0 });
    expect(localCharges()).toHaveLength(1);
    expect(localCharges()[0]).toMatchObject({ amountMinor: 4200, currency: "USD" });
    expect(localCharges()[0].idempotencyKey).toBe(`${(added as { id: string }).id}:2026-03`);
  });

  it("uses the machine clock by default", async () => {
    const defaults = { MONGODB_URI: env.MONGODB_URI };
    expect(await createRecurringService(defaults).runDue("nobody")).toEqual({
      succeeded: 0,
      failed: 0,
      skipped: 0,
      pending: 0,
    });
  });
});
