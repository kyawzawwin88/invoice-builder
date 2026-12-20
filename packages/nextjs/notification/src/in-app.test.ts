import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createInAppNotifications } from "./in-app";

let server: MongoMemoryServer;
let client: MongoClient;

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  client = await new MongoClient(server.getUri()).connect();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

describe("in-app notifications", () => {
  it("keeps the first notice for a repeated key and scopes reads to the owner", async () => {
    const at = new Date("2026-01-01T00:00:00Z");
    const notices = createInAppNotifications(client.db("notice_a"), () => at);
    await notices.ensureIndexes();
    await notices.add("u1", "k1", "c1", "first");
    await notices.add("u1", "k1", "c1", "second");
    await notices.add("u1", "k2", "c1", "other");
    await notices.add("u1", "k3", "c2", "elsewhere");
    await notices.add("u2", "k1", "c1", "not mine");

    const mine = await notices.listForSubject("u1", "c1");
    expect(mine.map((notice) => notice.message)).toEqual(["other", "first"]);
    expect(mine[0]).toMatchObject({ subject: "c1", createdAt: at });
    expect(typeof mine[0].id).toBe("string");
    expect(await notices.listForSubject("u1", "c1", 1)).toHaveLength(1);
    expect(await notices.listForSubject("u3", "c1")).toEqual([]);
  });

  it("uses the clock of the machine by default", async () => {
    const notices = createInAppNotifications(client.db("notice_b"));
    await notices.add("u1", "k1", "c1", "hello");
    expect((await notices.listForSubject("u1", "c1"))[0].createdAt).toBeInstanceOf(Date);
  });
});
