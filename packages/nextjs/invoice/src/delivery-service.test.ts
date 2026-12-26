// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import {
  createDeliveryService,
  DELIVERY_RETRY_WINDOW_MS,
  DELIVERY_STALE_AFTER_MS,
  type Transmission,
  type Transmit,
} from "./delivery-service";
import { createDeliveryStore } from "./delivery-store";
import { startMongo } from "./test-support";

const START = new Date("2026-03-04T10:00:00Z").getTime();
const SENT: Transmission = { outcome: "sent" };
const FAILED: Transmission = { outcome: "failed", message: "rejected" };
const UNCONFIRMED: Transmission = { outcome: "unconfirmed", message: "unreachable" };
const to = { to: ["a@x.test"], cc: ["b@x.test"] };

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
  db = client.db(`deliveries_${database++}`);
  await createDeliveryStore(db).ensureIndexes();
});

afterEach(() => vi.restoreAllMocks());

const service = (store = createDeliveryStore(db)) => createDeliveryService({ deliveries: store, now: () => new Date(clock) });
const provider = (...results: Transmission[]) => {
  const transmit = vi.fn<Transmit>(async () => SENT);
  results.forEach((result) => transmit.mockResolvedValueOnce(result));
  return transmit;
};
const send = (transmit: Transmit, key = "key-1", invoiceId = "i1") => service().send("u1", invoiceId, { key, ...to }, transmit);
const only = async () => (await service().list("u1", "i1"))[0];
const retry = async (transmit: Transmit) => service().retry("u1", "i1", (await only()).id, transmit);
/** A provider call that does not answer until it is released. */
const held = () => {
  let release!: (result: Transmission) => void;
  let called!: () => void;
  const answer = new Promise<Transmission>((resolve) => (release = resolve));
  const calling = new Promise<void>((resolve) => (called = resolve));
  const transmit = vi.fn<Transmit>(() => {
    called();
    return answer;
  });
  return { transmit, release, calling };
};

describe("recording a delivery", () => {
  it("keeps a successful send with its recipients and time", async () => {
    const transmit = provider(SENT);
    expect(await send(transmit)).toEqual({ status: "sent", ...to });
    const view = await only();
    expect(view).toMatchObject({ ...to, status: "sent", retry: "none", attempts: [{ startedAt: new Date(START), outcome: "sent" }] });
    expect(transmit).toHaveBeenCalledWith(to, `invoice-delivery-${view.id}`);
  });

  it.each([
    [FAILED, "failed"],
    [UNCONFIRMED, "unconfirmed"],
  ] as const)("keeps %j as %s, to be retried", async (result, status) => {
    const message = "message" in result ? result.message : "";
    expect(await send(provider(result))).toEqual({ status, message });
    expect(await only()).toMatchObject({ status, retry: "offered", attempts: [{ outcome: status, message }] });
  });

  it("does not claim a failure when the sender itself throws", async () => {
    const transmit = vi.fn<Transmit>().mockRejectedValue(new Error("a@x.test"));
    expect(await send(transmit)).toEqual({ status: "unconfirmed", message: "The email could not be sent" });
  });

  it("belongs to its owner and invoice", async () => {
    await send(provider(FAILED));
    const { id } = await only();
    const transmit = provider();
    expect(await service().list("u2", "i1")).toEqual([]);
    expect(await service().retry("u2", "i1", id, transmit)).toBeNull();
    expect(await service().retry("u1", "i2", id, transmit)).toBeNull();
    expect(await service().retry("u1", "i1", "not-an-id", transmit)).toBeNull();
    expect(transmit).not.toHaveBeenCalled();
  });
});

describe("retrying", () => {
  it("adds an attempt to the same delivery with the stored recipients and key", async () => {
    const transmit = provider(FAILED, SENT);
    await send(transmit);
    clock += 1000;
    expect(await retry(transmit)).toEqual({ status: "sent", ...to });
    expect((await service().list("u1", "i1")).length).toBe(1);
    expect((await only()).attempts.map((attempt) => attempt.outcome)).toEqual(["failed", "sent"]);
    expect(transmit.mock.calls[1]).toEqual(transmit.mock.calls[0]);
  });

  it("never sends a sent delivery again", async () => {
    const transmit = provider(SENT);
    await send(transmit);
    const before = await only();
    expect(await retry(transmit)).toEqual({ status: "sent", ...to });
    expect(await only()).toEqual(before);
    expect(transmit).toHaveBeenCalledTimes(1);
  });

  it("stays unconfirmed when a later attempt is rejected, as the first may have arrived", async () => {
    const transmit = provider(UNCONFIRMED, FAILED);
    await send(transmit);
    expect(await retry(transmit)).toEqual({ status: "unconfirmed", message: "rejected" });
    expect(await only()).toMatchObject({ status: "unconfirmed", attempts: [{ outcome: "unconfirmed" }, { outcome: "failed" }] });
  });

  it("refuses an unconfirmed delivery once the provider may have forgotten its key", async () => {
    const transmit = provider(UNCONFIRMED);
    await send(transmit);
    clock += DELIVERY_RETRY_WINDOW_MS - 1;
    expect((await only()).retry).toBe("offered");
    clock += 1;
    expect((await only()).retry).toBe("expired");
    expect(await retry(transmit)).toEqual({ status: "expired" });
    expect(transmit).toHaveBeenCalledTimes(1);
  });

  it("still retries an old delivery that definitely failed", async () => {
    const transmit = provider(FAILED, SENT);
    await send(transmit);
    clock += DELIVERY_RETRY_WINDOW_MS * 2;
    expect(await retry(transmit)).toMatchObject({ status: "sent" });
  });
});

describe("repeated and concurrent submissions", () => {
  it("sends one delivery for the same key, however they arrive", async () => {
    const transmit = provider();
    const both = await Promise.all([send(transmit), send(transmit)]);
    await send(transmit);
    expect(transmit).toHaveBeenCalledTimes(1);
    expect(both.map((report) => report.status)).toContain("sent");
    expect((await service().list("u1", "i1")).length).toBe(1);
  });

  it("sends once for concurrent submissions with different keys", async () => {
    const { transmit, release, calling } = held();
    const first = send(transmit, "key-1");
    const second = send(transmit, "key-2");
    await calling;
    expect(await Promise.race([first, second])).toEqual({ status: "busy" });
    release(SENT);
    expect((await Promise.all([first, second])).map((report) => report.status).sort()).toEqual(["busy", "sent"]);
    expect(transmit).toHaveBeenCalledTimes(1);
  });

  it("refuses a new send, a repeat and a retry while one is sending", async () => {
    await send(provider(FAILED), "key-0");
    const failed = await only();
    const { transmit, release, calling } = held();
    const first = send(transmit);
    await calling;
    expect(await send(transmit, "key-2")).toEqual({ status: "busy" });
    expect(await send(transmit)).toEqual({ status: "sending" });
    expect(await service().retry("u1", "i1", failed.id, transmit)).toEqual({ status: "busy" });
    expect((await only()).attempts).toEqual([{ startedAt: new Date(START), outcome: "sending" }]);
    expect(await retry(transmit)).toEqual({ status: "sending" });
    expect(await send(provider(), "key-3", "i2")).toMatchObject({ status: "sent" });
    release(SENT);
    await first;
    expect(transmit).toHaveBeenCalledTimes(1);
  });

});

describe("concurrent retries", () => {
  it("calls the provider once for two retries at the same time", async () => {
    await send(provider(FAILED));
    const { id } = await only();
    const { transmit, release, calling } = held();
    const retries = [service().retry("u1", "i1", id, transmit), service().retry("u1", "i1", id, transmit)];
    await calling;
    expect(await Promise.race(retries)).toEqual({ status: "sending" });
    release(SENT);
    await Promise.all(retries);
    expect(transmit).toHaveBeenCalledTimes(1);
  });

  it("reports the other retry when it finished first", async () => {
    await send(provider(FAILED));
    const { id } = await only();
    const store = createDeliveryStore(db);
    const transmit = provider();
    const late = service({
      ...store,
      async restart(doc, next) {
        await service().retry("u1", "i1", id, provider(FAILED));
        return store.restart(doc, next);
      },
    });
    expect(await late.retry("u1", "i1", id, transmit)).toEqual({ status: "failed", message: "rejected" });
    expect(transmit).not.toHaveBeenCalled();
  });

});

describe("submissions that race the store", () => {
  it("reports the same key stored between the look-up and the write", async () => {
    const store = createDeliveryStore(db);
    const transmit = provider();
    const late = service({
      ...store,
      async insert(doc) {
        await send(provider(SENT));
        return store.insert(doc);
      },
    });
    expect(await late.send("u1", "i1", { key: "key-1", ...to }, transmit)).toEqual({ status: "sent", ...to });
    expect(transmit).not.toHaveBeenCalled();
  });

  it("has safe words for a failed delivery without a recorded message", async () => {
    const store = createDeliveryStore(db);
    await store.insert({ _id: new ObjectId(), ownerId: "u1", invoiceId: "i1", key: "key-1", ...to, status: "unconfirmed", attemptedAt: new Date(clock), attempts: [{ id: "a", startedAt: new Date(clock) }] });
    expect(await send(provider())).toEqual({ status: "unconfirmed", message: "The email could not be sent" });
  });

  it("stores a deliberate new send separately", async () => {
    const transmit = provider();
    await send(transmit, "key-1");
    await send(transmit, "key-2");
    expect((await service().list("u1", "i1")).length).toBe(2);
    expect(transmit.mock.calls[0][1]).not.toBe(transmit.mock.calls[1][1]);
  });
});

describe("attempts without a recorded outcome", () => {
  it("are unconfirmed after five minutes, and a late answer still counts", async () => {
    const { transmit, release, calling } = held();
    const first = send(transmit);
    await calling;
    clock += DELIVERY_STALE_AFTER_MS - 1;
    expect((await only()).status).toBe("sending");
    clock += 1;
    expect(await only()).toMatchObject({ status: "unconfirmed", retry: "offered", attempts: [{ outcome: "unconfirmed" }] });
    release(FAILED);
    await first;
    expect((await only()).status).toBe("failed");
  });

  it("keeps a late success over the retry that replaced it", async () => {
    const slow = held();
    const first = send(slow.transmit);
    await slow.calling;
    clock += DELIVERY_STALE_AFTER_MS;
    const newer = held();
    const second = retry(newer.transmit);
    await newer.calling;
    expect((await only()).attempts.map((attempt) => attempt.outcome)).toEqual(["unconfirmed", "sending"]);
    slow.release(SENT);
    await first;
    newer.release(FAILED);
    await second;
    expect((await only()).status).toBe("sent");
  });

  it.each([SENT, FAILED])("are never turned into a failure when %j cannot be stored", async (result) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const store = createDeliveryStore(db);
    const broken = async () => {
      throw new Error("write failed for a@x.test");
    };
    const report = await service({ ...store, accept: broken, reject: broken }).send("u1", "i1", { key: "k", ...to }, provider(result));
    expect(report.status).toBe(result.outcome);
    expect(log.mock.calls).toEqual([["Recording an invoice email delivery failed"]]);
    expect((await only()).status).toBe("sending");
    clock += DELIVERY_STALE_AFTER_MS;
    expect((await only()).status).toBe("unconfirmed");
  });
});
