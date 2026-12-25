import { createCustomerActions } from "./actions";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  csvJobs: {},
  service: { saveContact: vi.fn(), removeContact: vi.fn() },
}));

vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => "en" }));
vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: mocks.requireSession }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const { saveContact, removeContact } = createCustomerActions(async () => mocks.service as never, async () => mocks.csvJobs as never, "customer");

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }
  return data;
}

const entered = { name: "Ann", email: "ann@acme.test", role: "AP", recipient: "to" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1" });
});

describe("saveContact", () => {
  it("adds a contact for the signed-in user and clears the form", async () => {
    mocks.service.saveContact.mockResolvedValue({ ok: true });
    const state = await saveContact("cust", undefined, form(entered));
    expect(mocks.service.saveContact).toHaveBeenCalledWith("u1", "cust", null, entered);
    expect(state).toEqual({ saved: true, values: { name: "", email: "", role: "", recipient: "" } });
  });

  it("edits the named contact and keeps its values shown", async () => {
    mocks.service.saveContact.mockResolvedValue({ ok: true });
    const state = await saveContact("cust", undefined, form({ ...entered, contactId: "c1" }));
    expect(mocks.service.saveContact).toHaveBeenCalledWith("u1", "cust", "c1", entered);
    expect(state).toEqual({ saved: true, values: entered });
  });

  it("returns errors with the entered values", async () => {
    mocks.service.saveContact.mockResolvedValue({ ok: false, errors: { email: { key: "invalidEmail" } } });
    expect(await saveContact("cust", undefined, form(entered))).toEqual({
      errors: { email: "Enter a valid email address" },
      values: entered,
    });
  });

  it("is not found for a customer or contact the user does not own", async () => {
    mocks.service.saveContact.mockResolvedValue({ ok: false, notFound: true });
    await expect(saveContact("cust", undefined, form(entered))).rejects.toThrow("NOT_FOUND");
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(saveContact("cust", undefined, form(entered))).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.saveContact).not.toHaveBeenCalled();
  });
});

describe("removeContact", () => {
  it("removes and returns to the customer page", async () => {
    mocks.service.removeContact.mockResolvedValue({ ok: true });
    await expect(removeContact("cust", "c1")).rejects.toThrow("REDIRECT:/customers/cust");
    expect(mocks.service.removeContact).toHaveBeenCalledWith("u1", "cust", "c1");
  });

  it("sends a refused removal back with a flag", async () => {
    mocks.service.removeContact.mockResolvedValue({ ok: false, errors: { form: { key: "conflict" } } });
    await expect(removeContact("cust", "c1")).rejects.toThrow("REDIRECT:/customers/cust?contacts=refused");
  });

  it("is not found for a contact the user does not own", async () => {
    mocks.service.removeContact.mockResolvedValue({ ok: false, notFound: true });
    await expect(removeContact("cust", "c1")).rejects.toThrow("NOT_FOUND");
  });
});
