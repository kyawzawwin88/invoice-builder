// @vitest-environment node
import { createHash, createHmac } from "node:crypto";
import { MAX_MESSAGE_BYTES } from "./csv-job-contracts";
import { createCsvJobCallbackRoute } from "./csv-job-route";
import { FIELD_NAMES } from "./validation";

const URL_ = "https://app.test/api/webhooks/customer-csv";
const env = {
  CUSTOMER_CSV_CALLBACK_BASE_URL: "https://app.test",
  QSTASH_CURRENT_SIGNING_KEY: "current-key",
  QSTASH_NEXT_SIGNING_KEY: "next-key",
};

const b64 = (data: Buffer | string) => Buffer.from(data).toString("base64url");

function sign(key: string, body: string, claims: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  const payload = b64(
    JSON.stringify({
      iss: "Upstash",
      sub: URL_,
      exp: now + 300,
      nbf: now - 10,
      iat: now,
      jti: "jwt_1",
      body: createHash("sha256").update(body).digest("base64url"),
      ...claims,
    }),
  );
  const input = `${b64('{"alg":"HS256","typ":"JWT"}')}.${payload}`;
  return `${input}.${createHmac("sha256", key).update(input).digest("base64url")}`;
}

const service = { applyCallback: vi.fn() };
const route = createCsvJobCallbackRoute("freelancers", async () => service as never, env);

const row = Object.fromEntries(FIELD_NAMES.map((name) => [name, ""]));
const parsed = JSON.stringify({ event: "customer.csv.import.parsed", jobId: "j1", ownerId: "u1", rows: [row] });
const failed = JSON.stringify({ event: "customer.csv.export.failed", jobId: "j2", ownerId: "u1", reason: "Too many" });

const post = (body: string, signature?: string, handler = route) =>
  handler.POST(new Request(URL_, { method: "POST", body, headers: signature ? { "Upstash-Signature": signature } : {} }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("customer CSV callback route", () => {
  it("applies a parsed answer signed with the current key", async () => {
    const response = await post(parsed, sign("current-key", parsed));
    expect(response.status).toBe(200);
    expect(service.applyCallback).toHaveBeenCalledWith(JSON.parse(parsed));
  });

  it("applies a failed answer signed with the next key", async () => {
    expect((await post(failed, sign("next-key", failed))).status).toBe(200);
    expect(service.applyCallback).toHaveBeenCalledWith(expect.objectContaining({ reason: "Too many" }));
  });

  it.each([
    ["unsigned", () => undefined],
    ["signed with another key", () => sign("attacker-key", parsed)],
    ["signed for another body", () => sign("current-key", failed)],
    ["signed for another URL", () => sign("current-key", parsed, { sub: "https://evil.test/hook" })],
    ["expired", () => sign("current-key", parsed, { exp: Math.floor(Date.now() / 1000) - 600 })],
    ["not a JWT", () => "garbage"],
  ])("rejects a request that is %s with 401 and no state change", async (_name, signature) => {
    const response = await post(parsed, signature());
    expect(response.status).toBe(401);
    expect(service.applyCallback).not.toHaveBeenCalled();
  });

});

describe("customer CSV callback route body limit", () => {
  it("rejects a body over the 1 MB queue limit with 413 before checking anything else", async () => {
    const body = "x".repeat(MAX_MESSAGE_BYTES + 1);
    const response = await post(body, sign("current-key", body));
    expect(response.status).toBe(413);
    expect(service.applyCallback).not.toHaveBeenCalled();
  });

  it("stops reading a streamed body as soon as it crosses 1 MB", async () => {
    const chunk = new Uint8Array(MAX_MESSAGE_BYTES / 2);
    let pulls = 0;
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        controller.enqueue(chunk);
      },
      cancel() {
        cancelled = true;
      },
    });
    const request = new Request(URL_, {
      method: "POST",
      body: stream,
      headers: { "Upstash-Signature": "any" },
      duplex: "half",
    } as RequestInit);
    const response = await route.POST(request);
    expect(response.status).toBe(413);
    expect(pulls).toBeLessThanOrEqual(4);
    expect(cancelled).toBe(true);
    expect(service.applyCallback).not.toHaveBeenCalled();
  });

});

describe("customer CSV callback route body decoding", () => {
  it("accepts a body of exactly 1 MB and reads multi-byte text from several chunks", async () => {
    const exact = "x".repeat(MAX_MESSAGE_BYTES);
    expect((await post(exact, sign("current-key", exact))).status).toBe(400);
    const bytes = Buffer.from(parsed.replace('"j1"', '"é1"'));
    const half = Math.floor(bytes.length / 2);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.subarray(0, half));
        controller.enqueue(bytes.subarray(half));
        controller.close();
      },
    });
    const body = bytes.toString("utf8");
    const response = await route.POST(
      new Request(URL_, {
        method: "POST",
        body: stream,
        headers: { "Upstash-Signature": sign("current-key", body) },
        duplex: "half",
      } as RequestInit),
    );
    expect(response.status).toBe(200);
    expect(service.applyCallback).toHaveBeenCalledWith(expect.objectContaining({ jobId: "é1" }));
  });

  it("counts bytes, not characters: 600,000 two-byte characters are over 1 MB", async () => {
    const body = "é".repeat(MAX_MESSAGE_BYTES / 2 + 1);
    expect((await post(body, sign("current-key", body))).status).toBe(413);
  });

  it("rejects a request with no body as unsigned for it", async () => {
    const response = await route.POST(new Request(URL_, { method: "POST", headers: { "Upstash-Signature": sign("current-key", parsed) } }));
    expect(response.status).toBe(401);
  });

});

describe("customer CSV callback route payload and environment", () => {
  it.each([
    ["not JSON", "nope"],
    ["an unknown event", JSON.stringify({ event: "customer.csv.other", jobId: "j1", ownerId: "u1" })],
    ["a request event", JSON.stringify({ event: "customer.csv.import.requested" })],
    ["a missing owner", JSON.stringify({ event: "customer.csv.import.failed", jobId: "j1", reason: "x" })],
    ["a row with a missing field", JSON.stringify({ event: "customer.csv.import.parsed", jobId: "j1", ownerId: "u1", rows: [{ name: "x" }] })],
  ])("rejects a signed but invalid payload (%s) with 400 and no state change", async (_name, body) => {
    const response = await post(body, sign("current-key", body));
    expect(response.status).toBe(400);
    expect(service.applyCallback).not.toHaveBeenCalled();
  });

  it.each([
    ["CUSTOMER_CSV_CALLBACK_BASE_URL", { ...env, CUSTOMER_CSV_CALLBACK_BASE_URL: "" }],
    ["QSTASH_CURRENT_SIGNING_KEY", { ...env, QSTASH_CURRENT_SIGNING_KEY: "" }],
    ["QSTASH_NEXT_SIGNING_KEY", { ...env, QSTASH_NEXT_SIGNING_KEY: "" }],
  ])("names %s when it is missing", async (name, badEnv) => {
    const handler = createCsvJobCallbackRoute("freelancers", async () => service as never, badEnv);
    const response = await post(parsed, sign("current-key", parsed), handler);
    expect(response.status).toBe(500);
    expect(await response.text()).toBe(`Missing required environment variable ${name}`);
  });

  it("reads the process environment by default", async () => {
    const handler = createCsvJobCallbackRoute("freelancers", async () => service as never);
    expect((await post(parsed, sign("x", parsed), handler)).status).toBe(500);
  });
});
