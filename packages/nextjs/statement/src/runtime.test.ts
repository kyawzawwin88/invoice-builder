// @vitest-environment node
import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createStatementRuntime, statementDbName } from "./runtime";
import { startMongo, subject } from "./test-support";

const APP_ID = "small-business";
const { closeStatementRuntime, getStatementService } = createStatementRuntime(APP_ID, async () => subject());
let server: MongoMemoryServer;

beforeAll(async () => {
  server = await startMongo();
});

afterAll(async () => {
  await closeStatementRuntime();
  await server.stop();
});

describe("statementDbName", () => {
  it("is scoped to the app and honours MONGODB_DB", () => {
    expect(statementDbName(APP_ID, {})).toBe("invoice_builder_small_business");
    expect(statementDbName(APP_ID, { MONGODB_DB: "prod" })).toBe("prod_small_business");
  });
});

describe("getStatementService", () => {
  it("fails on missing config and allows a later retry", async () => {
    await expect(getStatementService({})).rejects.toThrow("MONGODB_URI");
    const service = await getStatementService({ MONGODB_URI: server.getUri(), MONGODB_DB: "rt" });
    expect(typeof service.generate).toBe("function");
  });

  it("reuses the connection, stores in the app's database and reads queue and mail settings when used", async () => {
    const publishes: string[] = [];
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      publishes.push(String(url));
      return new Response(null, { status: 201 });
    });
    const env = {
      MONGODB_URI: server.getUri(),
      MONGODB_DB: "rt",
      QSTASH_URL: "http://qstash.test",
      QSTASH_TOKEN: "t",
      STATEMENT_PDF_WORKER_URL: "http://worker.test/statements/pdf",
      STATEMENT_CALLBACK_BASE_URL: "http://app.test",
      NOTIFICATION_TRANSPORT: "recording",
    };
    const service = await getStatementService(env);
    expect(await service.generate("u1", "c1")).toEqual({ ok: true });
    expect(publishes).toEqual(["http://qstash.test/v2/publish/http://worker.test/statements/pdf"]);
    fetchSpy.mockRestore();
    const client = await new MongoClient(server.getUri()).connect();
    expect(await client.db(statementDbName(APP_ID, { MONGODB_DB: "rt" })).collection("statements").countDocuments()).toBe(1);
    await client.close();
    const pdfBytes = Buffer.from("%PDF-1.4");
    await service.applyCallback({
      event: "statement.pdf.generated",
      statementId: (await service.panel("u1", "c1")).statement!.id,
      ownerId: "u1",
      pdfBase64: pdfBytes.toString("base64"),
    });
    expect(await service.send("u1", "c1")).toEqual({ ok: true });
  });

  it.each([
    ["rt_unknown", { NOTIFICATION_TRANSPORT: "mailput" }],
    ["rt_offline", { NOTIFICATION_TRANSPORT: "mailpit" }],
  ])("returns a failure when mail cannot be sent (%s)", async (database, mail) => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      if (String(url).endsWith("/api/v1/send")) {
        throw new TypeError("fetch failed");
      }
      return new Response(null, { status: 201 });
    });
    const service = await getStatementService({
      MONGODB_URI: server.getUri(),
      MONGODB_DB: database,
      QSTASH_URL: "http://qstash.test",
      QSTASH_TOKEN: "t",
      STATEMENT_PDF_WORKER_URL: "http://worker.test/statements/pdf",
      STATEMENT_CALLBACK_BASE_URL: "http://app.test",
      ...mail,
    });
    await service.generate("u1", "c1");
    const statementId = (await service.panel("u1", "c1")).statement!.id;
    await service.applyCallback({ event: "statement.pdf.generated", statementId, ownerId: "u1", pdfBase64: "JVBERi0x" });
    expect(await service.send("u1", "c1")).toEqual({ ok: false, error: "The email could not be sent" });
    fetchSpy.mockRestore();
  });

  it("reports missing queue settings by name only", async () => {
    const service = await getStatementService({ MONGODB_URI: server.getUri(), MONGODB_DB: "rt2" });
    expect(await service.generate("u1", "c1")).toEqual({
      ok: false,
      error: "Missing required environment variable STATEMENT_CALLBACK_BASE_URL",
    });
  });
});
