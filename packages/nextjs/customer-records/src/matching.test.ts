// @vitest-environment node
import type { MongoMemoryServer } from "mongodb-memory-server";
import { CONTRACT, PROJECT } from "./definition";
import { createRecordsRuntime } from "./runtime";
import { startMongo } from "./test-support";

const owns = async () => true;
const contracts = createRecordsRuntime("matching-test", [CONTRACT], owns);
const projects = createRecordsRuntime("matching-test", [PROJECT], owns);
let server: MongoMemoryServer;

beforeAll(async () => {
  server = await startMongo();
});

afterAll(async () => {
  await contracts.closeRecordsRuntime();
  await server.stop();
});

describe("record runtime of one app", () => {
  it("keeps each caller's own kinds on the shared connection", async () => {
    const env = { MONGODB_URI: server.getUri() };
    expect(Object.keys((await (await contracts.getRecordService(env)).list("u", "c"))!)).toEqual(["contract"]);
    expect(Object.keys((await (await projects.getRecordService(env)).list("u", "c"))!)).toEqual(["project"]);
  });

  it("matches one field value across the listed customers of one owner", async () => {
    const service = await projects.getRecordService({ MONGODB_URI: server.getUri() });
    for (const [owner, customer, status] of [["u", "c1", "Active"], ["u", "c2", "Active"], ["u", "c1", "Planned"], ["u", "c3", "Active"], ["v", "c1", "Active"]]) {
      await service.save(owner, customer, "project", null, { name: `${owner}${customer}`, contract: "", status });
    }
    const found = await service.listMatching("u", ["c1", "c2"], "project", "status", "Active");
    expect(found.map(({ customerId, values }) => `${customerId}:${values.name}`)).toEqual(["c1:uc1", "c2:uc2"]);
    const all = await service.listAcross("u", ["c1", "c2"], "project");
    expect(all.map(({ values }) => values.name)).toEqual(["uc1", "uc2", "uc1"]);
  });
});
