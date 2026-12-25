import { createInvoiceActions } from "./actions";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  voidInvoice: vi.fn(),
  getService: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: mocks.requireSession }),
}));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const { voidInvoice } = createInvoiceActions(mocks.getService, false, "customer");

function submit(fields: Record<string, string> = { reason: "Mistake", by: "intruder", at: "1999-01-01" }) {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => data.set(name, value));
  return voidInvoice("abc", undefined, data);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1" });
  mocks.getService.mockResolvedValue({ voidInvoice: mocks.voidInvoice });
});

describe("voidInvoice action", () => {
  it("voids as the signed-in user, taking only the reason from the form", async () => {
    mocks.voidInvoice.mockResolvedValue({ ok: true });
    await expect(submit()).resolves.toBeUndefined();
    expect(mocks.voidInvoice).toHaveBeenCalledWith("u1", "abc", "Mistake");
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("sends an empty reason when the form has none", async () => {
    mocks.voidInvoice.mockResolvedValue({ ok: false, reason: "invalid", error: "reasonRequired" });
    await expect(submit({})).resolves.toEqual({ error: "Reason is required" });
    expect(mocks.voidInvoice).toHaveBeenCalledWith("u1", "abc", "");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it.each(["draft", "void", "paid", "has-payments"])("says why it was refused as %s and re-renders", async (reason) => {
    mocks.voidInvoice.mockResolvedValue({ ok: false, reason });
    await expect(submit()).resolves.toEqual({ refused: reason });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("is not found for an invoice the user does not have", async () => {
    mocks.voidInvoice.mockResolvedValue({ ok: false, reason: "not-found" });
    await expect(submit()).rejects.toThrow("NOT_FOUND");
  });

  it("reports a failure without leaking it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.voidInvoice.mockRejectedValue(new Error("down"));
    await expect(submit()).resolves.toEqual({ refused: "failed" });
    log.mockRestore();
  });

  it("changes nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(submit()).rejects.toThrow("REDIRECT:/login");
    expect(mocks.getService).not.toHaveBeenCalled();
  });
});
