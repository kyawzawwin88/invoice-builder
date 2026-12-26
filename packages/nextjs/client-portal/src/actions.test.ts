import { createPortalActions } from "./actions";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  get: vi.fn(),
  del: vi.fn(),
  service: { sendLink: vi.fn(), revokeLink: vi.fn(), pay: vi.fn(), endSession: vi.fn(), resolve: vi.fn() },
}));

const locale = vi.hoisted(() => ({ language: "en" as "en" | "my" }));
vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => locale.language }));
vi.mock("@invoice-builder/nextjs-auth", () => ({ createAuth: () => ({ requireSession: mocks.requireSession }) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.get, delete: mocks.del }) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const actions = createPortalActions(async () => mocks.service as never, undefined, "customer");
const form = (setupToken?: unknown) => {
  const data = new FormData();
  if (setupToken !== undefined) {
    data.set("setupToken", setupToken as string);
  }
  return data;
};

beforeEach(() => {
  vi.clearAllMocks();
  locale.language = "en";
  mocks.requireSession.mockResolvedValue({ userId: "u1", email: "a@b.co" });
});

describe("sendPortalLink", () => {
  it("sends for the signed-in workspace user's own customer", async () => {
    mocks.service.sendLink.mockResolvedValue({ ok: true, sentTo: "ap@acme.test" });
    expect(await actions.sendPortalLink("c1")).toEqual({ sent: "ap@acme.test" });
    expect(mocks.service.sendLink).toHaveBeenCalledWith("u1", "c1");
  });

  it("shows why nothing was sent", async () => {
    mocks.service.sendLink.mockResolvedValue({ ok: false, error: "noEmail" });
    expect(await actions.sendPortalLink("c1")).toEqual({ error: "Add an email address for this customer before sending a portal link" });
  });

  it("is not found for a customer of another workspace", async () => {
    mocks.service.sendLink.mockResolvedValue({ ok: false, notFound: true });
    await expect(actions.sendPortalLink("c1")).rejects.toThrow("NOT_FOUND");
  });

  it("needs a workspace-user session: a portal session does not count", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(actions.sendPortalLink("c1")).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.sendLink).not.toHaveBeenCalled();
  });
});

describe("revokePortalLink", () => {
  it("revokes for the signed-in user and returns to the customer", async () => {
    mocks.service.revokeLink.mockResolvedValue(true);
    await expect(actions.revokePortalLink("c1", "l1")).rejects.toThrow("REDIRECT:/customers/c1");
    expect(mocks.service.revokeLink).toHaveBeenCalledWith("u1", "l1");
  });

  it("needs a workspace-user session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(actions.revokePortalLink("c1", "l1")).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.revokeLink).not.toHaveBeenCalled();
  });
});

describe("payPortalInvoice", () => {
  const session = { ownerId: "u1", customerId: "c1" };

  it("pays with the session's own workspace and customer, never one from the request", async () => {
    mocks.get.mockReturnValue({ value: "portal-token" });
    mocks.service.resolve.mockResolvedValue(session);
    mocks.service.pay.mockResolvedValue({ ok: true });
    expect(await actions.payPortalInvoice("i1", undefined, form("tok_visa"))).toEqual({ paid: true });
    expect(mocks.service.pay).toHaveBeenCalledWith(session, "i1", "tok_visa");
  });

  it("sends a visitor without a valid session to the portal page and charges nothing", async () => {
    mocks.get.mockReturnValue(undefined);
    await expect(actions.payPortalInvoice("i1", undefined, form("tok_visa"))).rejects.toThrow("REDIRECT:/portal");
    expect(mocks.service.pay).not.toHaveBeenCalled();
  });

  it("treats a missing or non-text token as empty", async () => {
    mocks.get.mockReturnValue({ value: "portal-token" });
    mocks.service.resolve.mockResolvedValue(session);
    mocks.service.pay.mockResolvedValue({ ok: false, error: "setupTokenMissing" });
    expect(await actions.payPortalInvoice("i1", undefined, form())).toEqual({ error: expect.stringContaining("payment method first") });
    await actions.payPortalInvoice("i1", undefined, form(new Blob(["x"])));
    expect(mocks.service.pay).toHaveBeenNthCalledWith(1, session, "i1", "");
    expect(mocks.service.pay).toHaveBeenNthCalledWith(2, session, "i1", "");
  });

  it("is not found for an invoice that is not the session customer's", async () => {
    mocks.get.mockReturnValue({ value: "portal-token" });
    mocks.service.resolve.mockResolvedValue(session);
    mocks.service.pay.mockResolvedValue({ ok: false, notFound: true });
    await expect(actions.payPortalInvoice("i-other", undefined, form("tok_visa"))).rejects.toThrow("NOT_FOUND");
  });
});

describe("signOutOfPortal", () => {
  it("ends the session and clears the portal cookie only", async () => {
    mocks.get.mockReturnValue({ value: "portal-token" });
    await expect(actions.signOutOfPortal()).rejects.toThrow("REDIRECT:/portal");
    expect(mocks.service.endSession).toHaveBeenCalledWith("portal-token");
    expect(mocks.del).toHaveBeenCalledWith("ib_portal");
  });

  it("just clears the cookie when there is no session", async () => {
    mocks.get.mockReturnValue(undefined);
    await expect(actions.signOutOfPortal()).rejects.toThrow("REDIRECT:/portal");
    expect(mocks.service.endSession).not.toHaveBeenCalled();
  });
});

describe("portal errors for an app that bills clients, in Burmese", () => {
  it("names the client in the workspace user's language", async () => {
    locale.language = "my";
    mocks.service.sendLink.mockResolvedValue({ ok: false, error: "noEmail" });
    const clients = createPortalActions(async () => mocks.service as never, undefined, "client");
    expect(await clients.sendPortalLink("c1")).toEqual({ error: expect.stringContaining("ဤကလိုင်းယင့်") });
  });
});
