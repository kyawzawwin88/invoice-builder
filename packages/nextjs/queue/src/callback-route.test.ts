import { createHash, createHmac } from "node:crypto";
import { z } from "zod";
import { createQstashCallbackRoute, MAX_MESSAGE_BYTES } from "./callback-route";

const URL_ = "https://app.test/api/webhooks/x";
const env = { QSTASH_CURRENT_SIGNING_KEY: "current-key", QSTASH_NEXT_SIGNING_KEY: "next-key" };

const b64 = (data: Buffer | string) => Buffer.from(data).toString("base64url");

function sign(key: string, body: string, sub = URL_) {
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: "Upstash", sub, exp: now + 300, nbf: now - 10, iat: now, jti: "j", body: createHash("sha256").update(body).digest("base64url") };
  const input = `${b64('{"alg":"HS256","typ":"JWT"}')}.${b64(JSON.stringify(claims))}`;
  return `${input}.${createHmac("sha256", key).update(input).digest("base64url")}`;
}

const apply = vi.fn();
const options = { env, url: () => URL_, schema: z.strictObject({ id: z.string() }), invalidMessage: "Invalid event", apply };
const route = createQstashCallbackRoute(options);
const good = JSON.stringify({ id: "1" });

const post = (body: string | undefined, signature?: string, handler = route) =>
  handler.POST(new Request(URL_, { method: "POST", body, headers: signature ? { "Upstash-Signature": signature } : {} }));

beforeEach(() => {
  apply.mockReset();
});

describe("createQstashCallbackRoute", () => {
  it.each(["current-key", "next-key"])("applies an event signed with the %s", async (key) => {
    expect((await post(good, sign(key, good))).status).toBe(200);
    expect(apply).toHaveBeenCalledWith({ id: "1" });
  });

  it.each([
    ["no signature", undefined],
    ["a forged signature", sign("attacker", good)],
    ["another body's signature", sign("current-key", "{}")],
    ["another URL's signature", sign("current-key", good, "https://evil.test")],
  ])("answers 401 to %s and applies nothing", async (_name, signature) => {
    expect((await post(good, signature)).status).toBe(401);
    expect(apply).not.toHaveBeenCalled();
  });

  it.each(["not json", '{"id":1}', ""])("answers 400 to a signed payload %j", async (body) => {
    const response = await post(body || undefined, sign("current-key", body));
    expect(response.status).toBe(400);
    expect(await response.text()).toBe("Invalid event");
    expect(apply).not.toHaveBeenCalled();
  });

  it("refuses a body over 1 MB before checking it", async () => {
    const big = "x".repeat(MAX_MESSAGE_BYTES + 1);
    expect((await post(big, sign("current-key", big))).status).toBe(413);
    expect(apply).not.toHaveBeenCalled();
  });

  it("answers 500 naming only the missing variable", async () => {
    const unconfigured = createQstashCallbackRoute({ ...options, env: {} });
    const response = await post(good, "sig", unconfigured);
    expect(response.status).toBe(500);
    expect(await response.text()).toBe("Missing required environment variable QSTASH_CURRENT_SIGNING_KEY");
  });
});
