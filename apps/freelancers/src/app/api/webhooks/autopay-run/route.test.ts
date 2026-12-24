// @vitest-environment node
import { createHash, createHmac } from "node:crypto";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({ runAllDue: vi.fn() }));
vi.mock("../../../../domains/recurring-invoicing/runtime", () => ({
  createRecurringService: () => ({ runAllDue: mocks.runAllDue }),
}));

const URL_ = "https://freelancers.test/api/webhooks/autopay-run";

function sign(key: string, body: string): string {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const head = encode({ alg: "HS256", typ: "JWT" });
  const claims = encode({
    iss: "Upstash",
    sub: URL_,
    exp: now + 300,
    nbf: now - 10,
    iat: now,
    jti: "j1",
    body: createHash("sha256").update(body).digest("base64url"),
  });
  return `${head}.${claims}.${createHmac("sha256", key).update(`${head}.${claims}`).digest("base64url")}`;
}

const keys = {
  AUTOPAY_RUN_BASE_URL: "https://freelancers.test",
  QSTASH_CURRENT_SIGNING_KEY: "current-key",
  QSTASH_NEXT_SIGNING_KEY: "next-key",
};

const call = (headers: Record<string, string> = {}) =>
  POST(new Request(URL_, { method: "POST", body: "{}", headers }));

describe("POST /api/webhooks/autopay-run", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    Object.assign(process.env, keys);
    mocks.runAllDue.mockReset();
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it("runs every owner's due charges for a validly signed call", async () => {
    mocks.runAllDue.mockResolvedValue({ succeeded: 3, failed: 1, skipped: 0, pending: 0, draftsCreated: 1, draftsFailed: 0, owners: 2, failedOwners: 0 });
    const response = await call({ "Upstash-Signature": sign("current-key", "{}") });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, succeeded: 3, owners: 2 });
  });

  it("answers 500 when an owner's run failed, so QStash delivers again", async () => {
    mocks.runAllDue.mockResolvedValue({ succeeded: 0, failed: 0, skipped: 0, pending: 0, draftsCreated: 0, draftsFailed: 0, owners: 1, failedOwners: 1 });
    expect((await call({ "Upstash-Signature": sign("current-key", "{}") })).status).toBe(500);
  });

  it("answers 500 when a draft could not be created, and reports the draft counts", async () => {
    mocks.runAllDue.mockResolvedValue({ draftsCreated: 2, draftsFailed: 1, owners: 1, failedOwners: 0 });
    const response = await call({ "Upstash-Signature": sign("current-key", "{}") });
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ ok: false, draftsCreated: 2, draftsFailed: 1 });
  });

  it("refuses calls with no signature or a wrong one, and runs nothing", async () => {
    expect((await call()).status).toBe(401);
    expect((await call({ "Upstash-Signature": sign("other-key", "{}") })).status).toBe(401);
    expect(mocks.runAllDue).not.toHaveBeenCalled();
  });
});
