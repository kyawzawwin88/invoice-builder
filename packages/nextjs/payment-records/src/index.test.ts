// @vitest-environment node
import { createHash, createHmac } from "node:crypto";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createPaymentRecordActions, createPaymentRecordCallbackRoute } from "./index";
import { createPaymentRecordRuntime, paymentCallbackUrl } from "./runtime";

const URL_ = "https://app.test/api/webhooks/payment-csv";
let server: MongoMemoryServer;
let env: Record<string, string>;

const b64 = (data: Buffer | string) => Buffer.from(data).toString("base64url");

function sign(body: string) {
  const now = Math.floor(Date.now() / 1000);
  const hash = createHash("sha256").update(body).digest("base64url");
  const claims = { iss: "Upstash", sub: URL_, exp: now + 300, nbf: now - 10, iat: now, jti: "j", body: hash };
  const input = `${b64('{"alg":"HS256","typ":"JWT"}')}.${b64(JSON.stringify(claims))}`;
  return `${input}.${createHmac("sha256", "current-key").update(input).digest("base64url")}`;
}

const post = (body: string, signature?: string) =>
  createPaymentRecordCallbackRoute("small-business", env).POST(
    new Request(URL_, { method: "POST", body, headers: signature ? { "Upstash-Signature": signature } : {} }),
  );

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  env = {
    MONGODB_URI: server.getUri(),
    CUSTOMER_CSV_CALLBACK_BASE_URL: "https://app.test",
    QSTASH_CURRENT_SIGNING_KEY: "current-key",
    QSTASH_NEXT_SIGNING_KEY: "next-key",
  };
});

afterAll(async () => {
  await createPaymentRecordRuntime("small-business").close();
  await server.stop();
});

describe("payment record runtime", () => {
  it("builds the callback URL per app", () => {
    expect(paymentCallbackUrl("small-business", env)).toBe(URL_);
  });

  it("fails on missing config, allows a retry and reuses one connection", async () => {
    const runtime = createPaymentRecordRuntime("small-business");
    await runtime.close();
    await expect(runtime.getService({})).rejects.toThrow("MONGODB_URI");
    const service = await runtime.getService(env);
    expect(await service.list("u1")).toEqual([]);
    expect((await (await runtime.getService()).list("u1"))).toEqual([]);
  });

  it("reads the worker settings only when an import starts", async () => {
    const service = await createPaymentRecordRuntime("small-business").getService(env);
    const settings = { dateFormat: "YYYY-MM-DD", currency: "USD" } as const;
    expect(await service.startImport("u1", "a,b", ["date", "amount"], settings)).toMatchObject({ ok: false });
    const configured = await createPaymentRecordRuntime("small-business").getService({
      ...env, CUSTOMER_CSV_WORKER_URL: "http://worker", QSTASH_URL: "http://127.0.0.1:1", QSTASH_TOKEN: "t",
    });
    expect(await configured.startImport("u1", "a,b", ["date", "amount"], settings)).toMatchObject({ ok: false });
  });
});

describe("payment record callback route", () => {
  const body = JSON.stringify({ event: "payment.csv.import.failed", jobId: "j1", ownerId: "u1", reason: "no" });

  it("refuses an unsigned request", async () => {
    expect((await post(body)).status).toBe(401);
  });

  it("applies a signed answer", async () => {
    expect((await post(body, sign(body))).status).toBe(200);
  });

  it("refuses a signed payload that is not a callback event", async () => {
    const bad = JSON.stringify({ event: "payment.csv.import.parsed", jobId: "j1", ownerId: "u1", rows: [] });
    const response = await post(bad, sign(bad));
    expect([response.status, await response.text()]).toEqual([400, "Invalid payment CSV event"]);
  });

  it("reads the process environment by default", async () => {
    const route = createPaymentRecordCallbackRoute("small-business");
    const request = new Request(URL_, { method: "POST", body, headers: { "Upstash-Signature": sign(body) } });
    expect((await route.POST(request)).status).toBe(500);
  });

  it("builds the app's actions", () => {
    expect(Object.keys(createPaymentRecordActions("small-business"))).toEqual(["importPaymentRecords", "paymentImportStatus"]);
  });
});
