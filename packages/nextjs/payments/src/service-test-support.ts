import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInAppNotifications } from "@invoice-builder/nextjs-notification/in-app";
import { createLocalPaymentProvider, type PaymentProvider } from "./provider";
import { createPaymentsService } from "./service";
import { createPaymentsStore } from "./store";
import { startMongo } from "./test-support";

export const consent = { setupToken: "tok_visa", consent: "on" };

/** Starts MongoDB for the test file and returns factories of payments services and empty databases. */
export function setupPayments() {
  let server: MongoMemoryServer;
  let client: MongoClient;
  let n = 0;

  beforeAll(async () => {
    server = await startMongo();
    client = await new MongoClient(server.getUri()).connect();
  });

  afterAll(async () => {
    await client.close();
    await server.stop();
  });

  const freshDb = () => client.db(`svc_${n++}`);

  async function setup(provider: PaymentProvider = createLocalPaymentProvider(), owns = true) {
    const db = freshDb();
    const store = createPaymentsStore(db);
    const notices = createInAppNotifications(db);
    await Promise.all([store.ensureIndexes(), notices.ensureIndexes()]);
    const service = createPaymentsService({
      store,
      provider,
      notices,
      ownsCustomer: async () => owns,
      now: () => new Date("2026-03-01T00:00:00Z"),
    });
    return { service, store, db };
  }

  return { setup, freshDb };
}
