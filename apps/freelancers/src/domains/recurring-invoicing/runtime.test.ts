// @vitest-environment node
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createPaymentsRuntime, localCharges } from "@invoice-builder/nextjs-payments";
import { createRecurringService } from "./runtime";

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@invoice-builder/nextjs-workspace", () => ({
  createWorkspaceServices: () => ({ getCustomerService: async () => ({ get: mocks.get }) }),
}));
const owns = async () => true;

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
    const bare = createRecurringService({}, now, owns);
    expect(await bare.addSchedule(OWNER, { ...schedule, amountMinor: 0 })).toEqual({
      ok: false,
      error: expect.stringMatching(/amount/),
    });
    await expect(bare.addSchedule(OWNER, schedule)).rejects.toThrow("MONGODB_URI");
    await expect(bare.addSchedule(OWNER, schedule)).rejects.toThrow("MONGODB_URI");
  });

  it("charges a due schedule once for an autopay customer, however often it is run", async () => {
    const service = createRecurringService(env, now, owns);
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

  it("reads back what was saved for a customer, next due first, and nobody else's", async () => {
    const service = createRecurringService(env, now, owns);
    const mine = { ...schedule, customerId: "e".repeat(24) };
    await service.addSchedule("owner-e", { ...mine, nextDueAt: new Date("2026-05-01T00:00:00Z") });
    await service.addSchedule("owner-e", { ...mine, amountMinor: 990 });
    await service.addSchedule("owner-e", { ...schedule, customerId: "f".repeat(24) });
    await service.addSchedule("owner-f", mine);
    const saved = await service.listSchedules("owner-e", mine.customerId);
    expect(saved.map(({ amountMinor }) => amountMinor)).toEqual([990, 4200]);
    expect(saved[0]).toMatchObject({ id: expect.any(String), ownerId: "owner-e", customerId: mine.customerId });
  });

  it("uses the machine clock by default", async () => {
    const defaults = { MONGODB_URI: env.MONGODB_URI };
    expect(await createRecurringService(defaults, undefined, owns).runDue("nobody")).toEqual({
      succeeded: 0,
      failed: 0,
      skipped: 0,
      pending: 0,
    });
  });

  it("takes a schedule only for a customer the owner has, as the customer pages decide it", async () => {
    const service = createRecurringService(env, now);
    mocks.get.mockResolvedValueOnce(null);
    expect(await service.addSchedule(OWNER, schedule)).toEqual({ ok: false, error: "Choose one of your customers" });
    mocks.get.mockResolvedValueOnce({ name: "Acme" });
    expect(await service.addSchedule(OWNER, schedule)).toEqual({ ok: true, id: expect.any(String) });
    expect(mocks.get).toHaveBeenCalledWith(OWNER, CUSTOMER);
  });

  it("charges what is due for every owner in one run, each on their own data", async () => {
    const other = "c".repeat(24);
    const service = createRecurringService(env, now, owns);
    const payments = await createPaymentsRuntime("freelancers", async () => true).getPaymentsService(env);
    const a = (await service.addSchedule("owner-a", { ...schedule, customerId: other })) as { id: string };
    const b = (await service.addSchedule("owner-b", { ...schedule, customerId: other })) as { id: string };
    await payments.enable("owner-a", other, { setupToken: "tok_visa", consent: "on" });

    const summary = await service.runAllDue();
    expect(summary).toMatchObject({ failedOwners: 0 });
    expect(summary.owners).toBeGreaterThanOrEqual(2);
    const keys = localCharges().map((charge) => charge.idempotencyKey);
    expect(keys).toContain(`${a.id}:2026-03`);
    expect(keys.some((key) => key.startsWith(b.id))).toBe(false); // owner-b never turned autopay on
    expect(await service.runAllDue()).toMatchObject({ succeeded: 0, failed: 0 });
  });

  it("keeps going when one owner's run throws, and counts it", async () => {
    const service = createRecurringService(env, now, owns);
    const real = service.runDue;
    service.runDue = vi.fn(async (ownerId: string) => {
      if (ownerId === "owner-c") {
        throw new Error("boom");
      }
      return real(ownerId);
    });
    await service.addSchedule("owner-c", { ...schedule, customerId: "d".repeat(24) });
    const summary = await service.runAllDue();
    expect(summary.failedOwners).toBe(1);
    expect(service.runDue).toHaveBeenCalledWith("owner-c");
    expect(summary.owners).toBeGreaterThanOrEqual(2);
  });
});
