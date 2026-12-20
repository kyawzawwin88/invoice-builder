// @vitest-environment node
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createCustomerService, type CustomerService } from "./service";
import { createCustomerStore } from "./store";
import { startMongo } from "./test-support";
import { EMPTY_VALUES, type FieldValues } from "./validation";

let server: MongoMemoryServer;
let client: MongoClient;

const input: FieldValues = {
  ...EMPTY_VALUES,
  name: "Acme",
  billingEmail: "billing@acme.test",
  line1: "1 Main St",
  country: "Singapore",
  defaultCurrency: "SGD",
  defaultPaymentTerms: "14",
};

const OWNER = "workspace-owner";
const INTRUDER = "workspace-intruder";
const MISSING = "ffffffffffffffffffffffff";

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

function serviceFor(db: Db): CustomerService {
  return createCustomerService(createCustomerStore(db));
}

async function seed(service: CustomerService, ownerId: string, name = "Acme") {
  const created = await service.create(ownerId, { ...input, name, billingEmail: `${name.replaceAll(" ", "")}@acme.test` });
  if (!created.ok) {
    throw new Error("seed failed");
  }
  return created.id;
}

describe("cross-workspace access to customers", () => {
  let db: Db;
  let service: CustomerService;
  let id: string;

  beforeEach(async () => {
    db = client.db(`scoping_${Math.random().toString(36).slice(2)}`);
    service = serviceFor(db);
    id = await seed(service, OWNER);
  });

  it("answers a read of another workspace's customer exactly like a missing id", async () => {
    expect(await service.get(INTRUDER, id)).toBeNull();
    expect(await service.get(INTRUDER, id)).toEqual(await service.get(INTRUDER, MISSING));
    expect(await service.getDetail(INTRUDER, id)).toBeNull();
    expect(await service.getDetail(INTRUDER, id)).toEqual(await service.getDetail(INTRUDER, MISSING));
  });

  it("denies an update from another workspace the same way as a missing id, without mutating", async () => {
    const attempt = { ...input, name: "Hijacked", billingEmail: "evil@acme.test" };
    const foreign = await service.update(INTRUDER, id, attempt, true);
    expect(foreign).toEqual({ ok: false, notFound: true });
    expect(foreign).toEqual(await service.update(INTRUDER, MISSING, attempt, true));
    expect(await service.get(OWNER, id)).toMatchObject({ name: "Acme", billingEmail: "Acme@acme.test" });
  });

  it("denies archive and unarchive from another workspace without mutating", async () => {
    expect(await service.archive(INTRUDER, id)).toBe(false);
    expect(await service.getDetail(OWNER, id)).toMatchObject({ archived: false });

    await service.archive(OWNER, id);
    expect(await service.unarchive(INTRUDER, id)).toEqual({ ok: false, notFound: true });
    expect(await service.getDetail(OWNER, id)).toMatchObject({ archived: true });
  });

  it("denies delete from another workspace without checking invoices or deleting", async () => {
    const invoices = vi.fn(async () => false);
    expect(await service.remove(INTRUDER, id, invoices)).toBe("notFound");
    expect(await service.remove(INTRUDER, id, invoices)).toBe(await service.remove(INTRUDER, MISSING, invoices));
    expect(invoices).not.toHaveBeenCalled();
    expect(await service.get(OWNER, id)).not.toBeNull();
  });

  it("lists and searches only the signed-in workspace's customers", async () => {
    await seed(service, INTRUDER, "Intruder Co");
    expect((await service.list(OWNER)).map((c) => c.name)).toEqual(["Acme"]);
    expect((await service.listSummaries(OWNER)).map((c) => c.id)).toEqual([id]);
    expect((await service.listSummaries(INTRUDER)).map((c) => c.name)).toEqual(["Intruder Co"]);
    expect(await service.listSummaries("nobody")).toEqual([]);
  });

  it("ignores another workspace's identical customer when checking duplicates", async () => {
    const result = await service.create(INTRUDER, input);
    expect(result).toMatchObject({ ok: true });
  });
});

describe("cross-app access to customers", () => {
  it("keeps the same workspace's customers in each app's own database", async () => {
    const suffix = Math.random().toString(36).slice(2);
    const freelancers = serviceFor(client.db(`apps_${suffix}_freelancers`));
    const recruitment = serviceFor(client.db(`apps_${suffix}_recruitment`));
    const id = await seed(freelancers, OWNER);

    expect(await recruitment.get(OWNER, id)).toBeNull();
    expect(await recruitment.getDetail(OWNER, id)).toBeNull();
    expect(await recruitment.list(OWNER)).toEqual([]);
    expect(await recruitment.archive(OWNER, id)).toBe(false);
    expect(await recruitment.update(OWNER, id, input, true)).toEqual({ ok: false, notFound: true });
    expect(await recruitment.remove(OWNER, id, async () => false)).toBe("notFound");
    expect(await freelancers.get(OWNER, id)).toMatchObject({ name: "Acme" });
  });
});
