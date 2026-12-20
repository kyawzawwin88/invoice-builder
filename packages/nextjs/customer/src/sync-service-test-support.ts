import { randomBytes } from "node:crypto";
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createCustomerService } from "./service";
import type { CustomerService } from "./service-types";
import { createCustomerStore } from "./store";
import type { ExternalRecord, Mapping } from "./sync-mapping";
import { createFakeAdapter, type ProviderAdapter, type ProviderId } from "./sync-providers";
import { createSyncService, type SyncService } from "./sync-service";
import { createSyncStore, type RunDoc, type SyncStore } from "./sync-store";
import { startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
/** Filled by `setupSyncDatabase` before each test file runs. */
export const shared = {} as { db: Db; customers: CustomerService; store: SyncStore };
export const key = randomBytes(32);
let clock = Date.now();
export const now = () => new Date(clock);
/** Moves the service's clock forward. */
export const advanceClock = (ms: number) => {
  clock += ms;
};
let counter = 0;
export const newOwner = () => `owner-${++counter}`;

export const rec = (id: string, fields: Record<string, string>): ExternalRecord => ({ id, fields });
export const BASE = { line1: "1 Main St", country: "Singapore" };
export const acme = (over: Record<string, string> = {}) =>
  rec("x1", { ...BASE, name: "Acme", email: "billing@acme.test", city: "Town", currency: "SGD", terms: "30", ...over });
export const MAPPING: Mapping = {
  name: "name",
  billingEmail: "email",
  line1: "line1",
  country: "country",
  city: "city",
  defaultCurrency: "currency",
  defaultPaymentTerms: "terms",
};

interface Harness {
  service: SyncService;
  records: ExternalRecord[];
  adapter: ProviderAdapter;
  owner: string;
  provider: ProviderId;
}

export function harness(over: Partial<ProviderAdapter> = {}, deps: { key?: Buffer | null; customers?: CustomerService } = {}): Harness {
  const records: ExternalRecord[] = [];
  const provider: ProviderId = "xero";
  const base = createFakeAdapter(provider);
  const adapter: ProviderAdapter = {
    ...base,
    fields: { name: "Name", email: "Email", line1: "Line 1", country: "Country", city: "City", currency: "Currency", terms: "Terms" },
    defaultMapping: MAPPING,
    fetchCustomers: async () => ({ records: [...records], errors: [] }),
    ...over,
  };
  const others = { quickbooks: createFakeAdapter("quickbooks"), hubspot: createFakeAdapter("hubspot") };
  const service = createSyncService({
    adapters: { xero: adapter, ...others },
    key: deps.key === undefined ? key : deps.key,
    customers: deps.customers ?? shared.customers,
    customerStore: createCustomerStore(shared.db),
    store: shared.store,
    now,
  });
  return { service, records, adapter, owner: newOwner(), provider };
}

export async function connect(h: Harness) {
  const begun = await h.service.beginConnect(h.owner, h.provider, "https://app/cb");
  expect(begun).toMatchObject({ ok: true });
  const state = new URL((begun as { url: string }).url).searchParams.get("state") as string;
  return h.service.completeConnect(h.owner, h.provider, { code: "fake", state }, "https://app/cb");
}

export async function synced(h: Harness) {
  const result = await h.service.sync(h.owner, h.provider);
  expect(result).toMatchObject({ ok: true });
  return (result as { run: RunDoc }).run;
}

export const listed = (h: Harness) => shared.customers.listSummaries(h.owner);
export const cityOf = async (h: Harness) => ((await shared.customers.get(h.owner, (await listed(h))[0].id)) as { city: string }).city;

/** Starts MongoDB for the test file and fills `shared.db`, `shared.customers` and `shared.store`. */
export function setupSyncDatabase(dbName: string) {
  beforeAll(async () => {
    server = await startMongo();
    client = await new MongoClient(server.getUri()).connect();
    shared.db = client.db(dbName);
    shared.customers = createCustomerService(createCustomerStore(shared.db));
    shared.store = createSyncStore(shared.db);
    await shared.store.ensureIndexes();
  });

  afterAll(async () => {
    await client.close();
    await server.stop();
  });
}
