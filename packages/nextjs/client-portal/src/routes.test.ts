import { createPortalLoginRoute } from "./routes";

const service = { startSession: vi.fn() };
const route = createPortalLoginRoute(async () => service as never, true);
const call = (token: string) =>
  route.GET(new Request("http://portal.test/portal/login/x"), { params: Promise.resolve({ token }) });

beforeEach(() => vi.clearAllMocks());

describe("portal login route", () => {
  it("sets a portal-only cookie and moves the token out of the address bar", async () => {
    const expiresAt = new Date("2026-03-02T00:00:00Z");
    service.startSession.mockResolvedValue({ token: "session-token", expiresAt });
    const response = await call("link-token");
    expect(service.startSession).toHaveBeenCalledWith("link-token");
    expect(response.headers.get("location")).toBe("http://portal.test/portal");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const cookie = response.headers.get("set-cookie") as string;
    expect(cookie).toContain("ib_portal=session-token");
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/Path=\/portal/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(cookie).not.toContain("ib_session");
  });

  it("sends an unknown, expired or revoked link to the invalid page without a cookie", async () => {
    service.startSession.mockResolvedValue(null);
    const response = await call("bad");
    expect(response.headers.get("location")).toBe("http://portal.test/portal/login/invalid");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("defaults the Secure flag from the environment", async () => {
    service.startSession.mockResolvedValue({ token: "t", expiresAt: new Date() });
    const response = await createPortalLoginRoute(async () => service as never).GET(
      new Request("http://portal.test/portal/login/x"),
      { params: Promise.resolve({ token: "a" }) },
    );
    expect(response.headers.get("set-cookie")).not.toMatch(/Secure/i);
  });
});
