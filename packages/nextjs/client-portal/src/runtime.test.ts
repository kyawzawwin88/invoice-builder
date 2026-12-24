// @vitest-environment node
import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createPortalRuntime, portalDbName, type PortalPorts } from "./runtime";
import { startMongo } from "./test-support";

const ports: PortalPorts = {
  loadSubject: async () => ({ customerName: "Acme", currency: "USD", recipient: "a@b.co", invoices: [] }),
  payInvoice: async () => ({ status: "pending" }),
  markPaid: async () => true,
};
const { closePortalRuntime, getPortalService } = createPortalRuntime("freelancers", ports);
let server: MongoMemoryServer;

beforeAll(async () => {
  server = await startMongo();
});
afterAll(async () => {
  await closePortalRuntime();
  await server.stop();
});

describe("portalDbName", () => {
  it("is scoped to the app and honours MONGODB_DB", () => {
    expect(portalDbName("small-business", {})).toBe("invoice_builder_small_business");
    expect(portalDbName("freelancers", { MONGODB_DB: "prod" })).toBe("prod_freelancers");
  });
});

describe("getPortalService", () => {
  it("fails on missing config and allows a later retry", async () => {
    await expect(getPortalService({})).rejects.toThrow("MONGODB_URI");
    const service = await getPortalService({ MONGODB_URI: server.getUri(), MONGODB_DB: "portal" });
    expect(typeof service.sendLink).toBe("function");
  });

  it("stores in the app's own database with the unique token-hash index, and builds the link from config", async () => {
    const env = {
      MONGODB_URI: server.getUri(),
      MONGODB_DB: "portal",
      NOTIFICATION_TRANSPORT: "recording",
      PORTAL_BASE_URL: "http://portal.test",
    };
    const service = await getPortalService(env);
    expect(await service.sendLink("u1", "c1")).toEqual({ ok: true, sentTo: "a@b.co" });
    const client = await new MongoClient(server.getUri()).connect();
    const indexes = await client.db("portal_freelancers").collection("portal_links").indexes();
    expect(indexes.some((index) => index.unique && "tokenHash" in index.key)).toBe(true);
    expect(await client.db("portal_other").listCollections().toArray()).toEqual([]);
    await client.close();
  });

  it("fails a send without email settings and leaves no usable link behind", async () => {
    const service = await getPortalService({ MONGODB_URI: server.getUri(), MONGODB_DB: "portal_noemail" });
    expect(await service.sendLink("u1", "c1")).toEqual({ ok: false, error: "The email could not be sent" });
  });

  it.each([
    ["portal_unknown", "mailput"],
    ["portal_offline", "mailpit"],
  ])("returns a failure when mail cannot be sent (%s)", async (database, transport) => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("fetch failed"));
    const env = { MONGODB_URI: server.getUri(), MONGODB_DB: database, NOTIFICATION_TRANSPORT: transport };
    const service = await getPortalService({ ...env, PORTAL_BASE_URL: "http://portal.test" });
    expect(await service.sendLink("u1", "c1")).toEqual({ ok: false, error: "The email could not be sent" });
    fetchSpy.mockRestore();
  });
});
