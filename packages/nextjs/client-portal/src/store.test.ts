// @vitest-environment node
import { MongoClient, ObjectId } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createPortalStore } from "./store";
import { startMongo } from "./test-support";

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

const at = (iso: string) => new Date(iso);
const link = (tokenHash: string, extra = {}) => ({
  ownerId: "u1",
  customerId: "c1",
  tokenHash,
  sentTo: "a@b.co",
  createdAt: at("2026-03-01T00:00:00Z"),
  expiresAt: at("2026-03-08T00:00:00Z"),
  ...extra,
});

describe("portal store", () => {
  it("keeps token hashes unique and expires sessions with a TTL index", async () => {
    const db = client.db("store_a");
    const store = createPortalStore(db);
    await store.ensureIndexes();
    await store.insertLink(link("h1"));
    await expect(store.insertLink(link("h1"))).rejects.toThrow();
    const indexes = await db.collection("portal_sessions").indexes();
    expect(indexes.some((index) => index.expireAfterSeconds === 0 && "expiresAt" in index.key)).toBe(true);
  });

  it("finds links by hash and id, lists newest first within the owner and customer only", async () => {
    const store = createPortalStore(client.db("store_b"));
    const first = await store.insertLink(link("h1"));
    await store.insertLink(link("h2", { createdAt: at("2026-03-02T00:00:00Z") }));
    await store.insertLink(link("h3", { ownerId: "u2" }));
    await store.insertLink(link("h4", { customerId: "c2" }));
    expect((await store.findLinkByHash("h1"))?._id).toEqual(first);
    expect((await store.findLinkById(first))?.tokenHash).toBe("h1");
    expect(await store.findLinkByHash("nope")).toBeNull();
    expect((await store.listLinks("u1", "c1")).map((doc) => doc.tokenHash)).toEqual(["h2", "h1"]);
  });

  it("revokes only the owner's active link, once", async () => {
    const store = createPortalStore(client.db("store_c"));
    const id = (await store.insertLink(link("h1"))).toHexString();
    expect(await store.revokeLink("u1", "not-an-id", at("2026-03-03T00:00:00Z"))).toBe(false);
    expect(await store.revokeLink("u1", new ObjectId().toHexString(), at("2026-03-03T00:00:00Z"))).toBe(false);
    expect(await store.revokeLink("u2", id, at("2026-03-03T00:00:00Z"))).toBe(false);
    expect(await store.revokeLink("u1", id, at("2026-03-03T00:00:00Z"))).toBe(true);
    expect(await store.revokeLink("u1", id, at("2026-03-04T00:00:00Z"))).toBe(false);
    expect((await store.findLinkByHash("h1"))?.revokedAt).toEqual(at("2026-03-03T00:00:00Z"));
  });

  it("stores, finds and deletes sessions by hash", async () => {
    const store = createPortalStore(client.db("store_d"));
    await store.insertSession({
      tokenHash: "s1",
      linkId: new ObjectId(),
      ownerId: "u1",
      customerId: "c1",
      createdAt: at("2026-03-01T00:00:00Z"),
      expiresAt: at("2026-03-02T00:00:00Z"),
    });
    expect((await store.findSessionByHash("s1"))?.customerId).toBe("c1");
    await store.deleteSession("s1");
    expect(await store.findSessionByHash("s1")).toBeNull();
  });
});
