import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { DEFAULT_PLAN, type Plans } from "./plan";
import { createCustomerService, type CustomerService } from "./service";
import { createCustomerStore } from "./store";
import { customerInput as input, startMongo } from "./test-support";

export const plans: Plans = {
  tiny: { label: "Tiny", activeCustomerLimit: 2 },
  small: { label: "Small", activeCustomerLimit: 3 },
  open: { label: "Open", activeCustomerLimit: null },
  [DEFAULT_PLAN]: { label: "Starter", activeCustomerLimit: 1 },
};

export const person = (name: string) => ({ ...input, name, billingEmail: `${name.toLowerCase()}@x.test` });

/** Starts MongoDB for the test file and returns a factory of workspaces on a given plan. */
export function setupWorkspaces(dbName: string) {
  let server: MongoMemoryServer;
  let client: MongoClient;
  let db: Db;
  let n = 0;

  beforeAll(async () => {
    server = await startMongo();
    client = await new MongoClient(server.getUri()).connect();
    db = client.db(dbName);
  });

  afterAll(async () => {
    await client.close();
    await server.stop();
  });

  return async function workspace(plan?: string, config: Plans = plans) {
    const ownerId = `owner-${++n}`;
    const store = createCustomerStore(db);
    if (plan) {
      await store.setPlan(ownerId, plan);
    }
    const service: CustomerService = createCustomerService(store, () => new Date("2026-03-04T00:00:00Z"), config);
    const add = async (name: string) => {
      const result = await service.create(ownerId, person(name));
      expect(result).toMatchObject({ ok: true });
      return (result as { id: string }).id;
    };
    /** A write that skips the service's limit check, as a concurrent request would. */
    const sneak = (name: string) =>
      db.collection("customers").insertOne({
        ...person(name),
        billingAddress: { line1: "1 Main St", line2: "", city: "", region: "", postalCode: "", country: "SG" },
        ownerId,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    return { ownerId, service, store, add, sneak };
  };
}
