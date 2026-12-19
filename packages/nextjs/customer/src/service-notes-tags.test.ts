// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createCustomerService, type CustomerService } from "./service";
import { createCustomerStore } from "./store";
import { customerInput, startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;
let service: CustomerService;
let id: string;
let clock: Date;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("notes_tags");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

beforeEach(async () => {
  await db.collection("customers").deleteMany({});
  clock = new Date("2026-03-01T00:00:00Z");
  service = createCustomerService(createCustomerStore(db), () => clock);
  const created = await service.create("u1", customerInput);
  id = created.ok ? created.id : "";
  clock = new Date("2026-03-02T00:00:00Z");
});

const stored = async (owner = "u1") => (await service.getNotesAndTags(owner, id)) ?? null;
const missing = new ObjectId().toHexString();
const notFound = { ok: false, notFound: true };

describe("customer notes", () => {
  it("reads a customer saved before notes existed as having none", async () => {
    expect(await stored()).toEqual({ notes: [], tags: [] });
  });

  it("adds, edits and removes notes with their timestamps", async () => {
    expect(await service.saveNote("u1", id, null, "  Prefers email  ")).toEqual({ ok: true });
    clock = new Date("2026-03-03T00:00:00Z");
    expect(await service.saveNote("u1", id, null, "Net 45 agreed")).toEqual({ ok: true });
    const [first, second] = (await stored())?.notes ?? [];
    expect(first).toMatchObject({
      text: "Prefers email",
      createdAt: new Date("2026-03-02T00:00:00Z"),
      updatedAt: new Date("2026-03-02T00:00:00Z"),
    });
    expect(second.text).toBe("Net 45 agreed");

    clock = new Date("2026-03-04T00:00:00Z");
    expect(await service.saveNote("u1", id, first.id, "Prefers phone")).toEqual({ ok: true });
    const edited = (await stored())?.notes ?? [];
    expect(edited[0]).toEqual({
      id: first.id,
      text: "Prefers phone",
      createdAt: new Date("2026-03-02T00:00:00Z"),
      updatedAt: new Date("2026-03-04T00:00:00Z"),
    });
    expect(edited[1]).toEqual(second);

    expect(await service.removeNote("u1", id, first.id)).toEqual({ ok: true });
    expect((await stored())?.notes).toEqual([second]);
  });

  it("rejects empty and over-long notes and stores nothing", async () => {
    expect(await service.saveNote("u1", id, null, "  ")).toEqual({ ok: false, error: "Note is required" });
    expect(await service.saveNote("u1", id, null, "x".repeat(2001))).toMatchObject({ ok: false });
    await service.saveNote("u1", id, null, "keep");
    const [note] = (await stored())?.notes ?? [];
    expect(await service.saveNote("u1", id, note.id, " ")).toMatchObject({ ok: false });
    expect((await stored())?.notes).toEqual([note]);
  });

  it("treats another owner's customer, a missing customer and an unknown note as not found", async () => {
    await service.saveNote("u1", id, null, "mine");
    expect(await service.getNotesAndTags("u2", id)).toBeNull();
    expect(await service.saveNote("u2", id, null, "x")).toEqual(notFound);
    expect(await service.removeNote("u2", id, "x")).toEqual(notFound);
    expect(await service.saveNote("u1", id, missing, "x")).toEqual(notFound);
    expect(await service.removeNote("u1", id, missing)).toEqual(notFound);
    expect(await service.saveNote("u1", "not-an-id", null, "x")).toEqual(notFound);
    expect((await stored())?.notes).toHaveLength(1);
  });

  it("refuses a write that lost a race with another change", async () => {
    const store = createCustomerStore(db);
    const racing = createCustomerService({
      ...store,
      findOwned: async (...args) => {
        const doc = await store.findOwned(...args);
        await db.collection("customers").updateOne({ _id: new ObjectId(id) }, { $set: { updatedAt: new Date() } });
        return doc;
      },
    });
    const conflict = { ok: false, error: "The customer changed while you were editing. Try again." };
    expect(await racing.saveNote("u1", id, null, "lost")).toEqual(conflict);
    expect((await stored())?.notes).toEqual([]);

    await service.saveNote("u1", id, null, "kept");
    const [note] = (await stored())?.notes ?? [];
    expect(await racing.removeNote("u1", id, note.id)).toEqual(conflict);
    expect((await stored())?.notes).toHaveLength(1);
  });
});

describe("customer tags", () => {
  it("adds and removes tags, keeping the first spelling", async () => {
    expect(await service.addTag("u1", id, "  VIP ")).toEqual({ ok: true });
    expect(await service.addTag("u1", id, "late payer")).toEqual({ ok: true });
    expect((await stored())?.tags).toEqual(["VIP", "late payer"]);
    expect(await service.removeTag("u1", id, "vip")).toEqual({ ok: true });
    expect((await stored())?.tags).toEqual(["late payer"]);
  });

  it("rejects empty, over-long and repeated tags", async () => {
    await service.addTag("u1", id, "VIP");
    expect(await service.addTag("u1", id, " ")).toEqual({ ok: false, error: "Tag is required" });
    expect(await service.addTag("u1", id, "t".repeat(41))).toMatchObject({ ok: false });
    expect(await service.addTag("u1", id, "vip")).toEqual({
      ok: false,
      error: "This customer already has that tag",
    });
    expect((await stored())?.tags).toEqual(["VIP"]);
  });

  it("treats another owner's customer, a missing customer and an unknown tag as not found", async () => {
    await service.addTag("u1", id, "VIP");
    expect(await service.addTag("u2", id, "x")).toEqual(notFound);
    expect(await service.removeTag("u2", id, "VIP")).toEqual(notFound);
    expect(await service.removeTag("u1", id, "other")).toEqual(notFound);
    expect(await service.addTag("u1", "not-an-id", "x")).toEqual(notFound);
    expect((await stored())?.tags).toEqual(["VIP"]);
  });

  it("removes a tag from a customer with none as not found", async () => {
    expect(await service.removeTag("u1", id, "VIP")).toEqual(notFound);
  });

  it("refuses a write that lost a race with another change", async () => {
    const store = createCustomerStore(db);
    const racing = createCustomerService({
      ...store,
      findOwned: async (...args) => {
        const doc = await store.findOwned(...args);
        await db.collection("customers").updateOne({ _id: new ObjectId(id) }, { $set: { updatedAt: new Date() } });
        return doc;
      },
    });
    const conflict = { ok: false, error: "The customer changed while you were editing. Try again." };
    expect(await racing.addTag("u1", id, "VIP")).toEqual(conflict);
    await service.addTag("u1", id, "Late");
    expect(await racing.removeTag("u1", id, "Late")).toEqual(conflict);
    expect((await stored())?.tags).toEqual(["Late"]);
  });

  it("puts each customer's tags on its list summary", async () => {
    await service.addTag("u1", id, "VIP");
    expect((await service.listSummaries("u1"))[0].tags).toEqual(["VIP"]);
    await db.collection("customers").updateOne({ _id: new ObjectId(id) }, { $unset: { tags: "" } });
    expect((await service.listSummaries("u1"))[0].tags).toEqual([]);
  });
});

describe("notes and tags stay internal", () => {
  const SECRET_NOTE = "SECRET-NOTE-never-share";
  const SECRET_TAG = "SECRET-TAG";

  beforeEach(async () => {
    await service.saveNote("u1", id, null, SECRET_NOTE);
    await service.addTag("u1", id, SECRET_TAG);
  });

  const leaks = (payload: unknown) => {
    const json = JSON.stringify(payload);
    return json.includes(SECRET_NOTE) || json.includes(SECRET_TAG) || /"(notes|tags)"/.test(json);
  };

  it("keeps them out of what an invoice copies from a customer", async () => {
    expect(leaks(await service.list("u1"))).toBe(false);
    const created = await service.create("u1", { ...customerInput, name: "Other", billingEmail: "o@x.test" });
    expect(leaks(created)).toBe(false);
  });

  it("keeps them out of the contacts an invoice email is addressed from", async () => {
    expect(leaks(await service.getContacts("u1", id))).toBe(false);
  });

  it("keeps them out of the customer fields shown for invoices and edits", async () => {
    expect(leaks(await service.get("u1", id))).toBe(false);
    expect(leaks(await service.getDetail("u1", id))).toBe(false);
  });

  it("does not drop them when the customer's own details are edited", async () => {
    await service.update("u1", id, { ...customerInput, name: "Acme 2" });
    expect(await stored()).toMatchObject({ tags: [SECRET_TAG] });
  });
});
