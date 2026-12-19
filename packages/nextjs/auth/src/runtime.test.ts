import type { MongoMemoryServer } from "mongodb-memory-server";
import { closeAuthRuntime, getAuthService } from "./runtime";
import { startMongo, testEnv } from "./test-support";

let server: MongoMemoryServer;

beforeAll(async () => {
  server = await startMongo();
});

afterAll(async () => {
  await closeAuthRuntime();
  await server.stop();
});

describe("getAuthService", () => {
  it("fails on missing config and allows a later retry", async () => {
    await expect(getAuthService({})).rejects.toThrow("AUTH_EMAIL_ENCRYPTION_KEY");
    const service = await getAuthService(testEnv(server.getUri()));
    await expect(service.register({ email: "a@b.co", password: "12345678" })).resolves.toEqual({
      ok: true,
    });
  });

  it("reuses the connection across calls", async () => {
    const first = await getAuthService(testEnv(server.getUri()));
    await expect(getAuthService({})).resolves.toBe(first);
  });

  it("close is safe when nothing is open", async () => {
    await closeAuthRuntime();
    await expect(closeAuthRuntime()).resolves.toBeUndefined();
  });
});
