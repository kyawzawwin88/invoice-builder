// @vitest-environment node
import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { CONTRACT, CONTRACT_AND_PROJECT_KINDS } from "./definition";
import { createRecordService } from "./service";
import { createRecordStore } from "./store";
import { startMongo } from "./test-support";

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

const contract = { title: "MSA", reference: "C-1", startDate: "2026-01-01", endDate: "", value: "100" };
const owned = new Set(["u1:cust", "u1:cust2", "u2:cust"]);

function setup() {
  n += 1;
  const db = client.db(`rec_${n}`);
  const store = createRecordStore(db);
  return { store, service: createRecordService(store, CONTRACT_AND_PROJECT_KINDS, async (o, c) => owned.has(`${o}:${c}`)) };
}

describe("record service", () => {
  it("adds, lists, edits and removes records of one customer", async () => {
    const { service } = setup();
    expect(await service.save("u1", "cust", "contract", null, contract)).toEqual({ ok: true });
    const listed = await service.list("u1", "cust");
    expect(listed?.contract).toHaveLength(1);
    expect(listed?.project).toEqual([]);
    const { id } = listed!.contract[0];
    expect(await service.save("u1", "cust", "contract", id, { ...contract, title: "SOW" })).toEqual({ ok: true });
    expect((await service.list("u1", "cust"))?.contract[0].values.title).toBe("SOW");
    expect(await service.remove("u1", "cust", "contract", id)).toBe(true);
    expect((await service.list("u1", "cust"))?.contract).toEqual([]);
  });

  it("refuses invalid values and unknown kinds without writing", async () => {
    const { service } = setup();
    expect(await service.save("u1", "cust", "contract", null, { ...contract, title: "" })).toMatchObject({ ok: false, problem: { key: "required", values: { field: "Title" } } });
    expect(await service.save("u1", "cust", "placement", null, contract)).toMatchObject({ ok: false, problem: { key: "notYours" } });
    expect(await service.remove("u1", "cust", "placement", "x")).toBe(false);
    expect((await service.list("u1", "cust"))?.contract).toEqual([]);
  });

  it("does not show, change or remove another user's or customer's records", async () => {
    const { service } = setup();
    await service.save("u1", "cust", "contract", null, contract);
    const { id } = (await service.list("u1", "cust"))!.contract[0];
    expect(await service.list("u1", "nobody")).toBeNull();
    expect((await service.list("u2", "cust"))?.contract).toEqual([]);
    expect((await service.list("u1", "cust2"))?.contract).toEqual([]);
    expect(await service.save("u2", "cust", "contract", id, { ...contract, title: "Hijack" })).toMatchObject({ ok: false, problem: { key: "gone", values: { noun: "contract" } } });
    expect(await service.save("u1", "nobody", "contract", null, contract)).toMatchObject({ ok: false, problem: { key: "notYours" } });
    expect(await service.remove("u2", "cust", "contract", id)).toBe(false);
    expect(await service.remove("u1", "nobody", "contract", id)).toBe(false);
    expect((await service.list("u1", "cust"))?.contract[0].values.title).toBe("MSA");
  });

  it("reports a record that no longer exists, including a malformed id", async () => {
    const { service } = setup();
    expect(await service.save("u1", "cust", "contract", "ffffffffffffffffffffffff", contract)).toMatchObject({ ok: false, problem: { key: "gone", values: { noun: "contract" } } });
    expect(await service.save("u1", "cust", "contract", "bad", contract)).toMatchObject({ ok: false, problem: { key: "gone", values: { noun: "contract" } } });
    expect(await service.remove("u1", "cust", "contract", "bad")).toBe(false);
  });
});

describe("record service references", () => {
  it("links a project to the same customer's contract only", async () => {
    const { service } = setup();
    await service.save("u1", "cust", "contract", null, contract);
    await service.save("u1", "cust2", "contract", null, contract);
    const mine = (await service.list("u1", "cust"))!.contract[0].id;
    const theirs = (await service.list("u1", "cust2"))!.contract[0].id;
    expect(await service.save("u1", "cust", "project", null, { name: "P", contract: mine, status: "Active" })).toEqual({ ok: true });
    expect(await service.save("u1", "cust", "project", null, { name: "P", contract: theirs, status: "Active" })).toMatchObject({ ok: false, problem: { key: "reference", values: { field: "contract" } } });
  });

  it("clears the contract of projects when the contract is removed", async () => {
    const { service } = setup();
    await service.save("u1", "cust", "contract", null, contract);
    const contractId = (await service.list("u1", "cust"))!.contract[0].id;
    await service.save("u1", "cust", "project", null, { name: "P", contract: contractId, status: "Active" });
    await service.save("u1", "cust", "project", null, { name: "Q", contract: "", status: "Planned" });
    expect(await service.remove("u1", "cust", "contract", contractId)).toBe(true);
    const projects = (await service.list("u1", "cust"))!.project;
    expect(projects.map((p) => p.values.contract)).toEqual(["", ""]);
  });

  it("removes a record that nothing references", async () => {
    const { service } = setup();
    await service.save("u1", "cust", "project", null, { name: "P", contract: "", status: "Active" });
    const { id } = (await service.list("u1", "cust"))!.project[0];
    expect(await service.remove("u1", "cust", "project", id)).toBe(true);
  });

  it("works for a single kind with no references", async () => {
    const store = createRecordStore(client.db("rec_single"));
    const service = createRecordService(store, [CONTRACT], async () => true);
    expect(await service.save("u1", "c", "contract", null, contract)).toEqual({ ok: true });
  });
});
