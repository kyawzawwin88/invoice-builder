import { NextRequest } from "next/server";
import { SESSION_COOKIE } from "./next-auth";
import { createAuthProxy, isStaticAsset } from "./proxy";
import type { AuthService } from "./service";

const service = { validateSession: vi.fn() } as unknown as AuthService;
const getService = vi.fn(async () => service);
const proxy = createAuthProxy({ getService });
const user = { userId: "1", email: "ada@example.com" };

vi.mock("./runtime", () => ({ getAuthService: async () => service }));

function request(path: string, token?: string): NextRequest {
  return new NextRequest(`http://localhost:3001${path}`, {
    headers: token ? { cookie: `${SESSION_COOKIE}=${token}` } : {},
  });
}

function location(response: Response): string | null {
  return response.headers.get("location");
}

beforeEach(() => vi.clearAllMocks());

describe("isStaticAsset", () => {
  it.each(["/_next/static/a.js", "/favicon.ico", "/logo.svg"])("exempts %s", (path) => {
    expect(isStaticAsset(path)).toBe(true);
  });
  it.each(["/", "/login", "/customers/new", "/customers/abc"])("does not exempt %s", (path) => {
    expect(isStaticAsset(path)).toBe(false);
  });
});

describe("webhooks", () => {
  it("lets signature-checked webhook deliveries through without a session lookup", async () => {
    const response = await proxy(request("/api/webhooks/statements"));
    expect(response.status).toBe(200);
    expect(getService).not.toHaveBeenCalled();
  });
});

describe("client portal", () => {
  it.each(["/portal", "/portal/login"])("lets %s through without a workspace session lookup", async (path) => {
    const response = await proxy(request(path));
    expect(response.status).toBe(200);
    expect(getService).not.toHaveBeenCalled();
  });
  it.each(["/portals", "/portal-x/login"])("still gates %s", async (path) => {
    const response = await proxy(request(path));
    expect(location(response)).toBe("http://localhost:3001/login");
  });
});

describe("signed out", () => {
  it.each(["/", "/dashboard", "/customers/new", "/customers/abc"])(
    "redirects %s to /login without a session lookup",
    async (path) => {
      const response = await proxy(request(path));
      expect(response.status).toBe(307);
      expect(location(response)).toBe("http://localhost:3001/login");
      expect(getService).not.toHaveBeenCalled();
    },
  );

  it("redirects when the cookie holds an unknown or expired session", async () => {
    vi.mocked(service.validateSession).mockResolvedValue(null);
    const response = await proxy(request("/dashboard", "stale"));
    expect(service.validateSession).toHaveBeenCalledWith("stale");
    expect(location(response)).toBe("http://localhost:3001/login");
  });

  it.each(["/login", "/register"])("lets %s render without a redirect", async (path) => {
    const response = await proxy(request(path));
    expect(location(response)).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("lets a stale cookie reach /login so there is no redirect loop", async () => {
    vi.mocked(service.validateSession).mockResolvedValue(null);
    const response = await proxy(request("/login", "stale"));
    expect(location(response)).toBeNull();
  });

  it.each(["/_next/static/chunk.js", "/favicon.ico"])("lets static asset %s through", async (path) => {
    const response = await proxy(request(path));
    expect(location(response)).toBeNull();
    expect(getService).not.toHaveBeenCalled();
  });
});

describe("signed in", () => {
  beforeEach(() => vi.mocked(service.validateSession).mockResolvedValue(user));

  it.each(["/dashboard", "/customers/new"])("lets %s render", async (path) => {
    const response = await proxy(request(path, "good"));
    expect(service.validateSession).toHaveBeenCalledWith("good");
    expect(location(response)).toBeNull();
  });

  it("redirects / to /dashboard", async () => {
    const response = await proxy(request("/", "good"));
    expect(response.status).toBe(307);
    expect(location(response)).toBe("http://localhost:3001/dashboard");
  });

  it.each(["/login", "/register"])("redirects %s to the app home", async (path) => {
    const response = await proxy(request(path, "good"));
    expect(location(response)).toBe("http://localhost:3001/dashboard");
  });
});

describe("default service", () => {
  it("validates against the shared runtime service", async () => {
    vi.mocked(service.validateSession).mockResolvedValue(user);
    const response = await createAuthProxy()(request("/dashboard", "good"));
    expect(location(response)).toBeNull();
    expect(service.validateSession).toHaveBeenCalledWith("good");
  });
});
