import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { randomBytes } from "node:crypto";
import { SESSION_TTL_MS } from "./config";
import { hashToken } from "./crypto";
import { verifyPassword } from "./password";
import { DUPLICATE_EMAIL, INVALID_LOGIN, createAuthService, type AuthService } from "./service";
import { createAuthStore, type AuthStore } from "./store";
import { startMongo } from "./test-support";

const config = { emailKey: randomBytes(32), hmacKey: randomBytes(32) };
const credentials = { email: "Ada@Example.com", password: "correct horse" };

let server: MongoMemoryServer;
let client: MongoClient;
let store: AuthStore;
let service: AuthService;
let clock = new Date("2026-01-01T00:00:00Z");

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  store = createAuthStore(client.db("service_test"));
  await store.ensureIndexes();
  service = createAuthService(store, config, () => clock);
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

beforeEach(async () => {
  clock = new Date("2026-01-01T00:00:00Z");
  await client.db("service_test").collection("users").deleteMany({});
  await client.db("service_test").collection("sessions").deleteMany({});
});

const users = () => client.db("service_test").collection("users");
const sessions = () => client.db("service_test").collection("sessions");

describe("register", () => {
  it("creates one user with no plaintext email or password", async () => {
    await expect(service.register(credentials)).resolves.toEqual({ ok: true });
    const docs = await users().find().toArray();
    expect(docs).toHaveLength(1);
    const raw = JSON.stringify(docs[0]);
    expect(raw.toLowerCase()).not.toContain("ada@");
    expect(raw).not.toContain("example.com");
    expect(raw).not.toContain("correct horse");
    expect(docs[0]?.passwordHash).toMatch(/^\$argon2id\$/);
    await expect(verifyPassword(docs[0]?.passwordHash, "correct horse")).resolves.toBe(true);
  });

  it("rejects an email differing only by case or whitespace", async () => {
    await service.register(credentials);
    await expect(
      service.register({ email: "  ada@example.COM ", password: "another pass" }),
    ).resolves.toEqual({ ok: false, error: DUPLICATE_EMAIL });
    await expect(users().countDocuments()).resolves.toBe(1);
  });

  it("rejects invalid input without writing", async () => {
    await expect(service.register({ email: "nope", password: "correct horse" })).resolves.toEqual({
      ok: false,
      error: "Enter a valid email address",
    });
    await expect(users().countDocuments()).resolves.toBe(0);
  });
});

describe("signIn", () => {
  beforeEach(async () => {
    await service.register(credentials);
  });

  it("creates a session row holding only the token hash and an expiry", async () => {
    const result = await service.signIn({ email: " ada@example.com", password: "correct horse" });
    if (!result.ok) throw new Error("expected sign-in to succeed");
    expect(Buffer.from(result.token, "base64url").length).toBeGreaterThanOrEqual(32);
    expect(result.expiresAt.getTime()).toBe(clock.getTime() + SESSION_TTL_MS);
    const rows = await sessions().find().toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.tokenHash).toBe(hashToken(result.token));
    expect(JSON.stringify(rows[0])).not.toContain(result.token);
    expect(rows[0]?.expiresAt).toEqual(result.expiresAt);
  });

  it("gives the same generic error for wrong password, unknown email, and bad input", async () => {
    const wrong = await service.signIn({ ...credentials, password: "wrong password" });
    const unknown = await service.signIn({ email: "who@example.com", password: "correct horse" });
    const malformed = await service.signIn({ email: "nope", password: "x" });
    for (const result of [wrong, unknown, malformed]) {
      expect(result).toEqual({ ok: false, error: INVALID_LOGIN });
    }
    await expect(sessions().countDocuments()).resolves.toBe(0);
  });
});

describe("validateSession and signOut", () => {
  async function signedIn(): Promise<string> {
    await service.register(credentials);
    const result = await service.signIn(credentials);
    if (!result.ok) throw new Error("expected sign-in to succeed");
    return result.token;
  }

  it("returns the decrypted user for a live session", async () => {
    const token = await signedIn();
    await expect(service.validateSession(token)).resolves.toEqual({
      userId: expect.any(String),
      email: "ada@example.com",
    });
  });

  it("stores the selected app and ignores an unknown stored value", async () => {
    const token = await signedIn();
    const session = await service.validateSession(token);
    await expect(service.selectApp(session!.userId, "recruitment")).resolves.toBeUndefined();
    await expect(service.validateSession(token)).resolves.toMatchObject({
      selectedApp: "recruitment",
    });
    await users().updateMany({}, { $set: { selectedApp: "retired-app" } });
    await expect(service.validateSession(token)).resolves.not.toHaveProperty("selectedApp");
  });

  it("rejects unknown tokens, expired sessions, and sessions of deleted users", async () => {
    const token = await signedIn();
    await expect(service.validateSession("unknown")).resolves.toBeNull();
    clock = new Date(clock.getTime() + SESSION_TTL_MS);
    await expect(service.validateSession(token)).resolves.toBeNull();
    clock = new Date("2026-01-01T00:00:00Z");
    await users().deleteMany({});
    await expect(service.validateSession(token)).resolves.toBeNull();
  });

  it("sign-out deletes the row so the token stops working", async () => {
    const token = await signedIn();
    await service.signOut(token);
    await expect(sessions().countDocuments()).resolves.toBe(0);
    await expect(service.validateSession(token)).resolves.toBeNull();
  });
});

describe("indexes", () => {
  it("declares unique lookups and a TTL on expiresAt", async () => {
    const userIndexes = await users().indexes();
    expect(userIndexes.find((i) => i.key.emailIndex)?.unique).toBe(true);
    const sessionIndexes = await sessions().indexes();
    expect(sessionIndexes.find((i) => i.key.tokenHash)?.unique).toBe(true);
    expect(sessionIndexes.find((i) => i.key.expiresAt)?.expireAfterSeconds).toBe(0);
  });
});
