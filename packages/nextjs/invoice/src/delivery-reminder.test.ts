// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createDeliveryService, DELIVERY_STALE_AFTER_MS, type Transmission, type Transmit } from "./delivery-service";
import { createDeliveryStore } from "./delivery-store";
import { startMongo } from "./test-support";

const START = new Date("2026-03-13T10:00:00Z").getTime();
const day = new Date("2026-03-13T00:00:00Z");
const to = { to: ["a@x.test"], cc: [] };
const SENT: Transmission = { outcome: "sent" };

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;
let clock = START;
let database = 0;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

beforeEach(async () => {
  clock = START;
  db = client.db(`reminder_deliveries_${database++}`);
  await createDeliveryStore(db).ensureIndexes();
});

const service = () => createDeliveryService({ deliveries: createDeliveryStore(db), now: () => new Date(clock) });
const provider = (result: Transmission = SENT) => vi.fn<Transmit>(async () => result);
const remind = (transmit: Transmit, on = day) => service().sendReminder("u1", "i1", { day: on, ...to }, transmit);
const list = () => service().list("u1", "i1");

describe("a reminder delivery", () => {
  it("is stored under its invoice and day before the provider is called", async () => {
    const seen: unknown[] = [];
    const transmit = vi.fn<Transmit>(async () => {
      seen.push(await db.collection("invoiceDeliveries").findOne({}));
      return SENT;
    });
    expect(await remind(transmit)).toEqual({ fresh: true, report: { status: "sent", ...to } });
    expect(seen).toMatchObject([{ key: "reminder-2026-03-13", kind: "reminder", status: "sending" }]);
    expect(await list()).toMatchObject([{ kind: "reminder", status: "sent", retry: "none" }]);
  });

  it("calls the provider once for repeated and concurrent sends", async () => {
    const transmit = provider();
    const results = await Promise.all([remind(transmit), remind(transmit), remind(transmit)]);
    expect(results.filter((result) => result.fresh)).toHaveLength(1);
    expect((await remind(transmit)).fresh).toBe(false);
    expect(transmit).toHaveBeenCalledTimes(1);
  });

  it("is sent once more only for another reminder day", async () => {
    const transmit = provider();
    await remind(transmit);
    expect((await remind(transmit, new Date("2026-03-20T00:00:00Z"))).fresh).toBe(true);
    expect(transmit).toHaveBeenCalledTimes(2);
  });

  it("stores nothing while another email of the invoice is being sent, and sends later", async () => {
    let release!: (result: Transmission) => void;
    let called!: () => void;
    const calling = new Promise<void>((resolve) => (called = resolve));
    const invoiceEmail = service().send("u1", "i1", { key: "form-key", ...to }, () => {
      called();
      return new Promise<Transmission>((resolve) => (release = resolve));
    });
    await calling;
    const transmit = provider();
    expect(await remind(transmit)).toEqual({ fresh: false, report: { status: "busy" } });
    expect(await list()).toHaveLength(1);
    release(SENT);
    await invoiceEmail;
    expect((await remind(transmit)).fresh).toBe(true);
    expect(transmit).toHaveBeenCalledTimes(1);
  });
});

describe("retrying a delivery", () => {
  it.each(["failed", "unconfirmed"] as const)("is not sent again, or retried, after it %s", async (outcome) => {
    const transmit = provider({ outcome, message: "no" });
    await remind(transmit);
    expect(await remind(transmit)).toEqual({ fresh: false, report: { status: outcome, message: "no" } });
    const [{ id, retry }] = await list();
    expect(retry).toBe("none");
    expect(await service().retry("u1", "i1", id, transmit)).toEqual({ status: "no-retry" });
    expect(transmit).toHaveBeenCalledTimes(1);
    expect((await list())[0].attempts).toHaveLength(1);
  });

  it("is not retried after it was left without an outcome", async () => {
    await createDeliveryStore(db).insert({ _id: new ObjectId(), ownerId: "u1", invoiceId: "i1", key: "reminder-2026-03-13", kind: "reminder", ...to, status: "sending", attemptedAt: new Date(START), attempts: [{ id: "a", startedAt: new Date(START) }] });
    clock += DELIVERY_STALE_AFTER_MS;
    const transmit = provider();
    expect(await remind(transmit)).toMatchObject({ fresh: false, report: { status: "unconfirmed" } });
    expect(await service().retry("u1", "i1", (await list())[0].id, transmit)).toEqual({ status: "no-retry" });
    expect(transmit).not.toHaveBeenCalled();
  });

  it("leaves a delivery stored without a kind an invoice email that can be retried", async () => {
    await service().send("u1", "i1", { key: "form-key", ...to }, provider({ outcome: "failed", message: "no" }));
    expect(await db.collection("invoiceDeliveries").findOne({})).not.toHaveProperty("kind");
    expect(await list()).toMatchObject([{ kind: "invoice", retry: "offered" }]);
  });
});
