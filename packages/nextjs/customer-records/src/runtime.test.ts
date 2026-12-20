// @vitest-environment node
import type { MongoMemoryServer } from "mongodb-memory-server";
import { CONTRACT_AND_PROJECT_KINDS } from "./definition";
import { createRecordsRuntime } from "./runtime";
import { startMongo } from "./test-support";

const { getRecordService, closeRecordsRuntime } = createRecordsRuntime("b2b-services", CONTRACT_AND_PROJECT_KINDS, async () => true);
let server: MongoMemoryServer;

beforeAll(async () => {
  server = await startMongo();
});

afterAll(async () => {
  await closeRecordsRuntime();
  await closeRecordsRuntime();
  await server.stop();
});

describe("getRecordService", () => {
  it("fails on missing config and allows a later retry", async () => {
    await expect(getRecordService({})).rejects.toThrow("MONGODB_URI");
    const service = await getRecordService({ MONGODB_URI: server.getUri(), MONGODB_DB: "recrt" });
    expect(await service.list("u", "c")).toEqual({ contract: [], project: [] });
  });

  it("reuses one connection", async () => {
    const first = await getRecordService({ MONGODB_URI: server.getUri() });
    await expect(getRecordService({})).resolves.toBe(first);
  });

  it("defaults to process.env", async () => {
    vi.stubEnv("MONGODB_URI", server.getUri());
    await expect(getRecordService()).resolves.toBeDefined();
    vi.unstubAllEnvs();
  });
});
