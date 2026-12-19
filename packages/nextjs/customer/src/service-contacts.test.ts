// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { emptyContactValues } from "./contacts";
import { createCustomerService, type CustomerService } from "./service";
import { createCustomerStore } from "./store";
import { customerInput, startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;
let service: CustomerService;
let id: string;

const ann = { name: "Ann", email: "ann@acme.test", role: "Accounts payable", recipient: "to" };
const bob = { name: "Bob", email: "bob@acme.test", role: "Controller", recipient: "cc" };

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("customer_contacts_test");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

beforeEach(async () => {
  await db.collection("customers").deleteMany({});
  service = createCustomerService(createCustomerStore(db));
  const created = await service.create("u1", customerInput);
  id = created.ok ? created.id : "";
});

const contactsOf = async (owner = "u1") => (await service.getContacts(owner, id))?.contacts ?? null;

describe("customer contacts", () => {
  it("reads a customer saved before contacts existed as having none", async () => {
    expect(await service.getContacts("u1", id)).toEqual({
      name: "Acme",
      billingEmail: "billing@acme.test",
      contacts: [],
    });
  });

  it("adds, edits and removes contacts", async () => {
    expect(await service.saveContact("u1", id, null, ann)).toEqual({ ok: true });
    expect(await service.saveContact("u1", id, null, bob)).toEqual({ ok: true });
    const [first, second] = (await contactsOf()) ?? [];
    expect(first).toMatchObject(ann);
    expect(second).toMatchObject(bob);

    expect(await service.saveContact("u1", id, second.id, { ...bob, role: "CFO" })).toEqual({ ok: true });
    expect((await contactsOf())?.[1]).toMatchObject({ id: second.id, role: "CFO" });

    expect(await service.removeContact("u1", id, second.id)).toEqual({ ok: true });
    expect(await contactsOf()).toHaveLength(1);
  });

  it("returns field errors for invalid input and stores nothing", async () => {
    expect(await service.saveContact("u1", id, null, emptyContactValues())).toMatchObject({
      ok: false,
      errors: { name: "Name is required" },
    });
    expect(await contactsOf()).toEqual([]);
  });

  it("rejects a repeated email case-insensitively, also when editing", async () => {
    await service.saveContact("u1", id, null, ann);
    expect(await service.saveContact("u1", id, null, { ...bob, email: "ANN@acme.test" })).toEqual({
      ok: false,
      errors: { email: "Another contact already uses this email" },
    });
    await service.saveContact("u1", id, null, bob);
    const second = ((await contactsOf()) ?? [])[1];
    expect(await service.saveContact("u1", id, second.id, { ...bob, email: "Ann@Acme.test" })).toMatchObject({
      ok: false,
    });
    expect(await service.saveContact("u1", id, second.id, { ...bob, name: "Robert" })).toEqual({ ok: true });
  });

  it("keeps at least one To once contacts exist", async () => {
    const noTo = { ...ann, recipient: "cc" };
    const refused = { ok: false, errors: { form: "Choose at least one contact to receive invoice emails as To" } };
    expect(await service.saveContact("u1", id, null, noTo)).toEqual(refused);

    await service.saveContact("u1", id, null, ann);
    const [first] = (await contactsOf()) ?? [];
    expect(await service.saveContact("u1", id, first.id, noTo)).toEqual(refused);
    expect(await service.removeContact("u1", id, first.id)).toEqual({ ok: true });

    await service.saveContact("u1", id, null, ann);
    await service.saveContact("u1", id, null, bob);
    const [only] = (await contactsOf()) ?? [];
    expect(await service.removeContact("u1", id, only.id)).toEqual(refused);
  });

  it("treats another owner's customer, a missing customer and an unknown contact as not found", async () => {
    await service.saveContact("u1", id, null, ann);
    const notFound = { ok: false, notFound: true };
    expect(await service.getContacts("u2", id)).toBeNull();
    expect(await service.saveContact("u2", id, null, bob)).toEqual(notFound);
    expect(await service.removeContact("u2", id, "x")).toEqual(notFound);
    expect(await service.saveContact("u1", id, new ObjectId().toHexString(), bob)).toEqual(notFound);
    expect(await service.removeContact("u1", id, new ObjectId().toHexString())).toEqual(notFound);
    expect(await service.saveContact("u1", "not-an-id", null, bob)).toEqual(notFound);
    expect(await contactsOf()).toHaveLength(1);
  });

  it("refuses a write that lost a race with another change", async () => {
    const times = [new Date("2026-03-01T00:00:00Z"), new Date("2026-03-02T00:00:00Z")];
    const store = createCustomerStore(db);
    const racing = createCustomerService(
      { ...store, findOwned: async (...args) => {
        const doc = await store.findOwned(...args);
        await db.collection("customers").updateOne({ _id: new ObjectId(id) }, { $set: { updatedAt: times[1] } });
        return doc && { ...doc, updatedAt: times[0] };
      } },
    );
    expect(await racing.saveContact("u1", id, null, ann)).toEqual({
      ok: false,
      errors: { form: "The contacts changed while you were editing. Try again." },
    });
    expect(await contactsOf()).toEqual([]);
  });
});
