import { createHmac, createHash } from "node:crypto";
import { createStatementCallbackRoute, createStatementPdfRoute } from "./route";

const locale = vi.hoisted(() => ({ language: "en" as "en" | "my" }));
vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => locale.language }));

const URL_ = "https://app.test/api/webhooks/statements";
const env = {
  STATEMENT_CALLBACK_BASE_URL: "https://app.test",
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

const service = { applyCallback: vi.fn(), pdf: vi.fn() };
const route = createStatementCallbackRoute("freelancers", async () => service as never, env);

const generated = JSON.stringify({ event: "statement.pdf.generated", statementId: "s1", ownerId: "u1", pdfBase64: "JVBERg==" });
const failed = JSON.stringify({ event: "statement.pdf.failed", statementId: "s1", ownerId: "u1", reason: "Could not render" });

const post = (body: string, signature?: string, handler = route) =>
  handler.POST(new Request(URL_, { method: "POST", body, headers: signature ? { "Upstash-Signature": signature } : {} }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("statement callback route", () => {
  it("applies a generated answer signed with the current key", async () => {
    const response = await post(generated, sign("current-key", generated));
    expect(response.status).toBe(200);
    expect(service.applyCallback).toHaveBeenCalledWith({
      event: "statement.pdf.generated",
      statementId: "s1",
      ownerId: "u1",
      pdfBase64: "JVBERg==",
    });
  });

  it("applies a failed answer signed with the next key", async () => {
    expect((await post(failed, sign("next-key", failed))).status).toBe(200);
    expect(service.applyCallback).toHaveBeenCalledWith(expect.objectContaining({ reason: "Could not render" }));
  });

  it("answers 200 for duplicates without surfacing them", async () => {
    service.applyCallback.mockResolvedValue("ignored");
    expect((await post(failed, sign("current-key", failed))).status).toBe(200);
  });
});

describe("statement callback route refusals", () => {
  it.each([
    ["unsigned", () => undefined],
    ["signed with another key", () => sign("attacker-key", generated)],
    ["signed for another body", () => sign("current-key", failed)],
    ["signed for another URL", () => sign("current-key", generated, { sub: "https://evil.test/hook" })],
    ["expired", () => sign("current-key", generated, { exp: Math.floor(Date.now() / 1000) - 600 })],
    ["not a JWT", () => "garbage"],
  ])("rejects a request that is %s with 401 and no state change", async (_name, signature) => {
    const response = await post(generated, signature());
    expect(response.status).toBe(401);
    expect(service.applyCallback).not.toHaveBeenCalled();
  });

  it.each([
    ["not JSON", "nope"],
    ["an unknown event", JSON.stringify({ event: "statement.pdf.other", statementId: "s1", ownerId: "u1" })],
    ["a request event", JSON.stringify({ event: "statement.pdf.requested" })],
    ["a missing owner", JSON.stringify({ event: "statement.pdf.failed", statementId: "s1", reason: "x" })],
  ])("rejects a signed but invalid payload (%s) with 400 and no state change", async (_name, body) => {
    const response = await post(body, sign("current-key", body));
    expect(response.status).toBe(400);
    expect(service.applyCallback).not.toHaveBeenCalled();
  });

  it.each([
    ["STATEMENT_CALLBACK_BASE_URL", { ...env, STATEMENT_CALLBACK_BASE_URL: "" }],
    ["QSTASH_CURRENT_SIGNING_KEY", { ...env, QSTASH_CURRENT_SIGNING_KEY: "" }],
    ["QSTASH_NEXT_SIGNING_KEY", { ...env, QSTASH_NEXT_SIGNING_KEY: "" }],
  ])("names %s when it is missing", async (name, badEnv) => {
    const handler = createStatementCallbackRoute("freelancers", async () => service as never, badEnv);
    const response = await post(generated, sign("current-key", generated), handler);
    expect(response.status).toBe(500);
    expect(await response.text()).toBe(`Missing required environment variable ${name}`);
  });

  it("reads the process environment by default", async () => {
    const handler = createStatementCallbackRoute("freelancers", async () => service as never);
    expect((await post(generated, sign("x", generated), handler)).status).toBe(500);
  });
});

describe("statement pdf route", () => {
  const auth = { requireSession: vi.fn() };
  const pdfRoute = createStatementPdfRoute(async () => service as never, auth as never);
  const get = (id = "ABC") => pdfRoute.GET(new Request("https://app.test/x"), { params: Promise.resolve({ id }) });

  beforeEach(() => {
    auth.requireSession.mockResolvedValue({ userId: "u1" });
  });

  it("downloads the owner's latest PDF as an attachment, never cached", async () => {
    service.pdf.mockResolvedValue(Buffer.from("%PDF-1.4"));
    const response = await get();
    expect(service.pdf).toHaveBeenCalledWith("u1", "abc");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toContain("attachment");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.text()).toBe("%PDF-1.4");
  });

  it("answers 404 for no PDF or a customer that is not the user's", async () => {
    service.pdf.mockResolvedValue(null);
    expect((await get()).status).toBe(404);
    locale.language = "my";
    expect(await (await get()).text()).toContain("ရှာမတွေ့ပါ");
    locale.language = "en";
  });

  it("needs a session", async () => {
    auth.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(get()).rejects.toThrow("REDIRECT:/login");
    expect(service.pdf).not.toHaveBeenCalled();
  });

  it("uses the shared auth by default", () => {
    expect(typeof createStatementPdfRoute(async () => service as never).GET).toBe("function");
  });
});
