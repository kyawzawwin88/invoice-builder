// @vitest-environment node
import { createHash, createHmac } from "node:crypto";
import { createScheduledRunRoute, scheduledRunUrl } from "./scheduled-route";

const PATH = "/api/run";
const URL_ = "https://app.test/api/run";
const env = {
  AUTOPAY_RUN_BASE_URL: "https://app.test/",
  QSTASH_CURRENT_SIGNING_KEY: "current-key",
  QSTASH_NEXT_SIGNING_KEY: "next-key",
};

function sign(key: string, body: string, sub = URL_): string {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const head = encode({ alg: "HS256", typ: "JWT" });
  const claims = encode({
    iss: "Upstash",
    sub,
    exp: now + 300,
    nbf: now - 10,
    iat: now,
    jti: "j1",
    body: createHash("sha256").update(body).digest("base64url"),
  });
  return `${head}.${claims}.${createHmac("sha256", key).update(`${head}.${claims}`).digest("base64url")}`;
}

const post = (route: { POST: (request: Request) => Promise<Response> }, signature?: string, body = "{}") =>
  route.POST(new Request(URL_, { method: "POST", body, headers: signature ? { "Upstash-Signature": signature } : {} }));

describe("scheduledRunUrl", () => {
  it("joins the base and path, preferring the app's own base", () => {
    expect(scheduledRunUrl("freelancers", PATH, env)).toBe(URL_);
    expect(scheduledRunUrl("b2b-services", PATH, { ...env, AUTOPAY_RUN_BASE_URL_B2B_SERVICES: "https://b2b.test" })).toBe(
      "https://b2b.test/api/run",
    );
    expect(() => scheduledRunUrl("freelancers", PATH, {})).toThrow("AUTOPAY_RUN_BASE_URL");
  });

  it("strips every trailing slash from the base, and only trailing ones, in linear time", () => {
    const url = (base: string) => scheduledRunUrl("freelancers", PATH, { AUTOPAY_RUN_BASE_URL: base });
    expect(url("https://app.test///")).toBe(URL_);
    expect(url("https://app.test//a//")).toBe("https://app.test//a/api/run");
    expect(url("/")).toBe(PATH);
    const adversarial = `https://app.test${"/".repeat(100_000)}x`;
    const started = Date.now();
    expect(url(adversarial)).toBe(`${adversarial}${PATH}`);
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("createScheduledRunRoute", () => {
  it("runs for a call signed with the current or the next key", async () => {
    const run = vi.fn(async () => ({ ok: true }));
    const route = createScheduledRunRoute("freelancers", PATH, run, env);
    expect((await post(route, sign("current-key", "{}"))).status).toBe(200);
    expect((await post(route, sign("next-key", "{}"))).status).toBe(200);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("answers 500 when the run was not ok", async () => {
    const route = createScheduledRunRoute("freelancers", PATH, async () => ({ ok: false }), env);
    expect((await post(route, sign("current-key", "{}"))).status).toBe(500);
  });

  it("refuses a missing, forged, tampered or wrong-URL signature before running", async () => {
    const run = vi.fn(async () => ({ ok: true }));
    const route = createScheduledRunRoute("freelancers", PATH, run, env);
    expect((await post(route)).status).toBe(401);
    expect((await post(route, "not.a.jwt")).status).toBe(401);
    expect((await post(route, sign("other-key", "{}"))).status).toBe(401);
    expect((await post(route, sign("current-key", "{}"), '{"x":1}')).status).toBe(401);
    expect((await post(route, sign("current-key", "{}", "https://evil.test/api/run"))).status).toBe(401);
    expect(run).not.toHaveBeenCalled();
  });

  it("answers 500 and runs nothing when the verification config is missing", async () => {
    const run = vi.fn(async () => ({ ok: true }));
    const route = createScheduledRunRoute("freelancers", PATH, run, { AUTOPAY_RUN_BASE_URL: "https://app.test" });
    const response = await post(route, sign("current-key", "{}"));
    expect(response.status).toBe(500);
    expect(await response.text()).toContain("QSTASH_CURRENT_SIGNING_KEY");
    expect(run).not.toHaveBeenCalled();
  });
});

describe("scheduledRunUrl with its own variable", () => {
  it("reads that variable and its per-app override, never autopay's", () => {
    const own = { AUTOPAY_RUN_BASE_URL: "https://autopay.test", REMINDER_RUN_BASE_URL: "https://remind.test/" };
    expect(scheduledRunUrl("b2b-services", PATH, own, "REMINDER_RUN_BASE_URL")).toBe(`https://remind.test${PATH}`);
    const override = { ...own, REMINDER_RUN_BASE_URL_B2B_SERVICES: "https://b2b.test" };
    expect(scheduledRunUrl("b2b-services", PATH, override, "REMINDER_RUN_BASE_URL")).toBe(`https://b2b.test${PATH}`);
    expect(() => scheduledRunUrl("freelancers", PATH, env, "REMINDER_RUN_BASE_URL")).toThrow("REMINDER_RUN_BASE_URL");
  });
});
