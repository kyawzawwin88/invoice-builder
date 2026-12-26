// @vitest-environment node
import { POST } from "./route";

const call = (headers: Record<string, string> = {}) =>
  POST(new Request("https://app.test/api/webhooks/reminder-run", { method: "POST", body: "{}", headers }));

describe("POST /api/webhooks/reminder-run", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("refuses calls with no signature or a forged one, before reading anything", async () => {
    vi.stubEnv("REMINDER_RUN_BASE_URL", "https://app.test");
    vi.stubEnv("QSTASH_CURRENT_SIGNING_KEY", "current-key");
    vi.stubEnv("QSTASH_NEXT_SIGNING_KEY", "next-key");
    vi.stubEnv("MONGODB_URI", "");
    expect((await call()).status).toBe(401);
    expect((await call({ "Upstash-Signature": "forged" })).status).toBe(401);
  });
});
