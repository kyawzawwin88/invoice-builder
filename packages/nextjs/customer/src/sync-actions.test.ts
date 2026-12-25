import { callbackUri, createSyncActions, createSyncCallbackRoute, syncPageUrl } from "./sync-actions";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  service: {
    overview: vi.fn(),
    beginConnect: vi.fn(),
    completeConnect: vi.fn(),
    disconnect: vi.fn(),
    saveMapping: vi.fn(),
    sync: vi.fn(),
  },
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => "en" }));
vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: mocks.requireSession }),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect, notFound: mocks.notFound }));

const headers = (values: Record<string, string> = { host: "app.test" }) => async () => new Headers(values);
const actions = createSyncActions(async () => mocks.service as never, headers());
const form = (entries: Record<string, string>) => {
  const data = new FormData();
  Object.entries(entries).forEach(([key, value]) => data.set(key, value));
  return data;
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1", email: "a@b.co" });
});

describe("syncPageUrl", () => {
  it("carries only a provider and a known code", () => {
    expect(syncPageUrl("xero", { notice: "synced" })).toBe("/customers/sync?provider=xero&notice=synced");
    expect(syncPageUrl("hubspot", { problem: "busy" })).toBe("/customers/sync?provider=hubspot&problem=busy");
  });
});

describe("callbackUri", () => {
  it("uses https for a public host and http for localhost", () => {
    expect(callbackUri(new Headers({ host: "app.test" }), "xero")).toBe("https://app.test/customers/sync/callback/xero");
    expect(callbackUri(new Headers({ host: "localhost:3001" }), "hubspot")).toBe("http://localhost:3001/customers/sync/callback/hubspot");
    expect(callbackUri(new Headers({ host: "127.0.0.1:3000" }), "xero")).toBe("http://127.0.0.1:3000/customers/sync/callback/xero");
  });

  it("follows the proxy headers, and falls back to localhost", () => {
    const proxied = new Headers({ host: "internal:3000", "x-forwarded-host": "pay.example", "x-forwarded-proto": "https" });
    expect(callbackUri(proxied, "quickbooks")).toBe("https://pay.example/customers/sync/callback/quickbooks");
    expect(callbackUri(new Headers(), "xero")).toBe("http://localhost:3000/customers/sync/callback/xero");
  });
});

describe("actions", () => {
  it("require a signed-in user and a known provider", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(actions.syncProvider(form({ provider: "xero" }))).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.sync).not.toHaveBeenCalled();
    mocks.requireSession.mockResolvedValue({ userId: "u1" });
    await expect(actions.syncProvider(form({ provider: "sage" }))).rejects.toThrow("NOT_FOUND");
    await expect(actions.connectProvider(new FormData())).rejects.toThrow("NOT_FOUND");
    expect(mocks.service.sync).not.toHaveBeenCalled();
  });

  it("connect sends the user to the provider, or back with the reason", async () => {
    mocks.service.beginConnect.mockResolvedValueOnce({ ok: true, url: "https://login.xero.com/x?state=S" });
    await expect(actions.connectProvider(form({ provider: "xero" }))).rejects.toThrow("REDIRECT:https://login.xero.com/x?state=S");
    expect(mocks.service.beginConnect).toHaveBeenCalledWith("u1", "xero", "https://app.test/customers/sync/callback/xero");
    mocks.service.beginConnect.mockResolvedValueOnce({ ok: false, problem: "not-configured" });
    await expect(actions.connectProvider(form({ provider: "xero" }))).rejects.toThrow(
      "REDIRECT:/customers/sync?provider=xero&problem=not-configured",
    );
  });

  it("disconnect acts for the signed-in user", async () => {
    await expect(actions.disconnectProvider(form({ provider: "hubspot" }))).rejects.toThrow(
      "REDIRECT:/customers/sync?provider=hubspot&notice=disconnected",
    );
    expect(mocks.service.disconnect).toHaveBeenCalledWith("u1", "hubspot");
  });

  it("sync, also as the retry, reports success or the reason", async () => {
    mocks.service.sync.mockResolvedValueOnce({ ok: true, run: {} });
    await expect(actions.syncProvider(form({ provider: "xero" }))).rejects.toThrow("notice=synced");
    mocks.service.sync.mockResolvedValueOnce({ ok: false, problem: "busy" });
    await expect(actions.syncProvider(form({ provider: "xero" }))).rejects.toThrow("problem=busy");
    expect(mocks.service.sync).toHaveBeenCalledWith("u1", "xero");
  });

  it("save the mapping using only the provider's own fields", async () => {
    mocks.service.overview.mockResolvedValue([{ id: "xero", fields: { n: "Name", e: "Email" } }]);
    mocks.service.saveMapping.mockResolvedValueOnce({ ok: true });
    await expect(
      actions.saveSyncMapping(form({ provider: "xero", "map-name": "n", "map-billingEmail": "e", "map-city": "evil" })),
    ).rejects.toThrow("notice=mapping-saved");
    expect(mocks.service.saveMapping).toHaveBeenCalledWith("u1", "xero", { name: "n", billingEmail: "e" });
    mocks.service.saveMapping.mockResolvedValueOnce({ ok: false, problem: "mapping-incomplete" });
    await expect(actions.saveSyncMapping(form({ provider: "xero", "map-name": "n" }))).rejects.toThrow("problem=mapping-incomplete");
  });

  it("save the mapping against no fields for a provider the overview lacks", async () => {
    mocks.service.overview.mockResolvedValue([]);
    mocks.service.saveMapping.mockResolvedValueOnce({ ok: false, problem: "mapping-incomplete" });
    await expect(actions.saveSyncMapping(form({ provider: "xero", "map-name": "n" }))).rejects.toThrow("problem");
    expect(mocks.service.saveMapping).toHaveBeenCalledWith("u1", "xero", {});
  });
});

describe("callback route", () => {
  const route = createSyncCallbackRoute(async () => mocks.service as never);
  const call = (provider: string, query = "code=c&state=s") =>
    route.GET(new Request(`https://app.test/customers/sync/callback/${provider}?${query}`, { headers: { host: "app.test" } }), { params: Promise.resolve({ provider }) });

  it("hands the query to the service and redirects with the outcome", async () => {
    mocks.service.completeConnect.mockResolvedValueOnce({ ok: true });
    const done = await call("quickbooks", "code=c&state=s&realmId=R");
    expect(done.status).toBe(303);
    expect(done.headers.get("Location")).toBe("/customers/sync?provider=quickbooks&notice=connected");
    expect(mocks.service.completeConnect).toHaveBeenCalledWith(
      "u1",
      "quickbooks",
      { code: "c", state: "s", realmId: "R" },
      "https://app.test/customers/sync/callback/quickbooks",
    );
    mocks.service.completeConnect.mockResolvedValueOnce({ ok: false, problem: "invalid-state" });
    expect((await call("xero")).headers.get("Location")).toBe("/customers/sync?provider=xero&problem=invalid-state");
  });

  it("needs a session and a known provider", async () => {
    await expect(call("sage")).rejects.toThrow("NOT_FOUND");
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(call("xero")).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.completeConnect).not.toHaveBeenCalled();
  });
});
