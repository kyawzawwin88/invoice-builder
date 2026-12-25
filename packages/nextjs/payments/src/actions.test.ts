import { createPaymentsActions } from "./actions";
import { CONSENT_TEXT } from "./validation";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  service: { beginSetup: vi.fn(), enable: vi.fn(), resume: vi.fn(), disable: vi.fn() },
  refresh: vi.fn(),
  language: "en" as "en" | "my",
}));

vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: mocks.requireSession }),
}));
vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => mocks.language }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const { beginSetup, enableAutopay, resumeAutopay, disableAutopay } = createPaymentsActions(async () => mocks.service as never, "customer");

function form(setupToken: string, consent?: string) {
  const data = new FormData();
  data.set("setupToken", setupToken);
  if (consent) {
    data.set("consent", consent);
  }
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.language = "en";
  mocks.requireSession.mockResolvedValue({ userId: "u1", email: "a@b.co" });
});

describe("enableAutopay", () => {
  it("saves for the signed-in user and refreshes the page", async () => {
    mocks.service.enable.mockResolvedValue({ ok: true });
    expect(await enableAutopay("c1", undefined, form("tok_a", "on"))).toEqual({ saved: true, values: { setupToken: "tok_a" } });
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(mocks.service.enable).toHaveBeenCalledWith("u1", "c1", { setupToken: "tok_a", consent: "on" }, CONSENT_TEXT);
  });

  it("echoes the token and errors, never the consent", async () => {
    mocks.service.enable.mockResolvedValue({ ok: false, errors: { consent: "consentRequired" } });
    expect(await enableAutopay("c1", undefined, form("tok_a"))).toEqual({
      errors: { consent: "Agree to automatic charging to turn on autopay" },
      values: { setupToken: "tok_a" },
    });
  });

  it("is not found for a customer the user does not own", async () => {
    mocks.service.enable.mockResolvedValue({ ok: false, notFound: true });
    await expect(enableAutopay("c9", undefined, form("tok_a", "on"))).rejects.toThrow("NOT_FOUND");
  });

  it("needs a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(enableAutopay("c1", undefined, form("tok_a", "on"))).rejects.toThrow("/login");
    expect(mocks.service.enable).not.toHaveBeenCalled();
  });
});

describe("beginSetup", () => {
  it("returns the provider token for the signed-in user's customer", async () => {
    mocks.service.beginSetup.mockResolvedValue({ ok: true, setupToken: "tok_local_x" });
    expect(await beginSetup("c1")).toEqual({ setupToken: "tok_local_x" });
    expect(mocks.service.beginSetup).toHaveBeenCalledWith("u1", "c1");
  });

  it("returns the error when the provider cannot start", async () => {
    mocks.service.beginSetup.mockResolvedValue({ ok: false, error: "providerStart" });
    expect(await beginSetup("c1")).toEqual({ error: "The payment provider could not start a payment method setup" });
  });

  it("is not found for a customer the user does not own, and needs a session", async () => {
    mocks.service.beginSetup.mockResolvedValue({ ok: false, notFound: true });
    await expect(beginSetup("c9")).rejects.toThrow("NOT_FOUND");
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(beginSetup("c1")).rejects.toThrow("/login");
  });
});

describe.each([
  ["disableAutopay", disableAutopay, "disable"],
  ["resumeAutopay", resumeAutopay, "resume"],
] as const)("%s", (_name, action, method) => {
  it("switches autopay for the signed-in user and refreshes the page", async () => {
    mocks.service[method].mockResolvedValue(true);
    await action("c1");
    expect(mocks.service[method]).toHaveBeenCalledWith("u1", "c1");
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("is not found when nothing is saved", async () => {
    mocks.service[method].mockResolvedValue(false);
    await expect(action("c1")).rejects.toThrow("NOT_FOUND");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

describe("in Burmese, for an app that bills clients", () => {
  const actions = createPaymentsActions(async () => mocks.service as never, "client");
  beforeEach(() => {
    mocks.language = "my";
  });

  it("stores the consent wording the user was shown, and translates the errors", async () => {
    mocks.service.enable.mockResolvedValue({ ok: false, errors: { setupToken: "providerSave" } });
    const state = await actions.enableAutopay("c1", undefined, form("tok_a", "on"));
    expect(state?.errors?.setupToken).toContain("မသိမ်းဆည်းနိုင်ပါ");
    expect(mocks.service.enable.mock.calls[0][3]).toContain("ကလိုင်းယင့်");
  });

  it("translates why the setup could not start", async () => {
    mocks.service.beginSetup.mockResolvedValue({ ok: false, error: "providerStart" });
    expect((await actions.beginSetup("c1"))?.error).toContain("မစတင်နိုင်ပါ");
  });
});
