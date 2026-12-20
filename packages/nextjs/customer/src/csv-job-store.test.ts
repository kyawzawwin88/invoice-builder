// @vitest-environment node
import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createCsvJobStore } from "./csv-job-store";
import { startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let store: ReturnType<typeof createCsvJobStore>;

const T0 = new Date("2026-03-01T10:00:00Z");
const T1 = new Date("2026-03-01T10:01:00Z");
const skipped = [{ row: 3, name: "", billingEmail: "", status: "invalid" as const, reasons: ["Name is required"] }];

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  store = createCsvJobStore(client.db("csv_job_store_test"));
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

describe("csv job store", () => {
  it("creates a queued job that only its owner can find", async () => {
    const id = await store.create("u1", "import", T0);
    expect(await store.find(id, "u1")).toMatchObject({ ownerId: "u1", kind: "import", status: "queued", createdAt: T0 });
    expect(await store.find(id, "intruder")).toBeNull();
    expect(await store.find("not-an-id", "u1")).toBeNull();
  });

  it("claims a queued import once", async () => {
    const id = await store.create("u-claim", "import", T0);
    expect(await store.claim(id, "intruder", "import", T1)).toBe(false);
    expect(await store.claim(id, "u-claim", "export", T1)).toBe(false);
    expect(await store.claim("not-an-id", "u-claim", "import", T1)).toBe(false);
    expect(await store.claim(id, "u-claim", "import", T1)).toBe(true);
    expect(await store.claim(id, "u-claim", "import", T1)).toBe(false);
    expect((await store.find(id, "u-claim"))?.status).toBe("applying");
  });

  it("finishes a claimed import with its counts and skipped rows", async () => {
    const id = await store.create("u-fin", "import", T0);
    await store.finishImport(id, "u-fin", 4, skipped, T1);
    expect((await store.find(id, "u-fin"))?.status).toBe("queued");
    await store.claim(id, "u-fin", "import", T0);
    await store.finishImport(id, "u-fin", 4, skipped, T1);
    expect(await store.find(id, "u-fin")).toMatchObject({ status: "finished", created: 4, skipped, updatedAt: T1 });
  });

  it("stores an export once, only for the owner's queued export", async () => {
    const id = await store.create("u-exp", "export", T0);
    const csv = Buffer.from("Name\r\n");
    expect(await store.finishExport(id, "intruder", csv, T1)).toBe(false);
    expect(await store.finishExport("not-an-id", "u-exp", csv, T1)).toBe(false);
    expect(await store.finishExport(id, "u-exp", csv, T1)).toBe(true);
    expect(await store.finishExport(id, "u-exp", Buffer.from("other"), T1)).toBe(false);
    const job = await store.find(id, "u-exp");
    expect(job?.status).toBe("finished");
    expect(Buffer.from(job?.csv?.buffer ?? []).toString()).toBe("Name\r\n");
  });

  it("does not store an export on an import job", async () => {
    const id = await store.create("u-kind", "import", T0);
    expect(await store.finishExport(id, "u-kind", Buffer.from("x"), T1)).toBe(false);
  });

  it("fails an open job once and never touches a finished one", async () => {
    const open = await store.create("u-fail", "import", T0);
    await store.fail(open, "intruder", "nope", T1);
    expect((await store.find(open, "u-fail"))?.status).toBe("queued");
    await store.fail(open, "u-fail", "The file could not be read", T1);
    expect(await store.find(open, "u-fail")).toMatchObject({ status: "failed", failureMessage: "The file could not be read" });

    const done = await store.create("u-fail", "export", T0);
    await store.finishExport(done, "u-fail", Buffer.from("x"), T1);
    await store.fail(done, "u-fail", "late", T1);
    expect((await store.find(done, "u-fail"))?.status).toBe("finished");
    await store.fail("not-an-id", "u-fail", "x", T1);
  });
});
