import { createInvoiceActions } from "./actions";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  recordPayment: vi.fn(),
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

const { recordPayment } = createInvoiceActions(mocks.getService, false, "customer");
const values = { amount: "5", date: "2026-03-10", reference: "TX-1" };

function submit() {
  const data = new FormData();
  Object.entries(values).forEach(([name, value]) => data.set(name, value));
  return recordPayment("abc", undefined, data);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1" });
  mocks.getService.mockResolvedValue({ recordPayment: mocks.recordPayment });
});

describe("recordPayment action", () => {
  it("records for the signed-in user and re-renders the page", async () => {
    mocks.recordPayment.mockResolvedValue({ ok: true });
    await expect(submit()).resolves.toEqual({ recorded: true });
    expect(mocks.recordPayment).toHaveBeenCalledWith("u1", "abc", values);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it.each(["draft", "void", "paid", "duplicate"])("says why it was refused as %s", async (reason) => {
    mocks.recordPayment.mockResolvedValue({ ok: false, reason });
    await expect(submit()).resolves.toEqual({ refused: reason });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("states the new remaining balance on the amount", async () => {
    mocks.recordPayment.mockResolvedValue({ ok: false, reason: "over-balance", remaining: 300, currency: "JPY" });
    await expect(submit()).resolves.toEqual({
      errors: { amount: "The amount is more than the remaining balance of ¥300" },
    });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("returns field errors without re-rendering", async () => {
    mocks.recordPayment.mockResolvedValue({ ok: false, reason: "invalid", errors: { date: "invalidDate" } });
    await expect(submit()).resolves.toEqual({ errors: { date: "Enter a valid date" } });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("is not found for an invoice the user does not have", async () => {
    mocks.recordPayment.mockResolvedValue({ ok: false, reason: "not-found" });
    await expect(submit()).rejects.toThrow("NOT_FOUND");
  });

  it("reports a failure without leaking it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.recordPayment.mockRejectedValue(new Error("down"));
    await expect(submit()).resolves.toEqual({ refused: "failed" });
    log.mockRestore();
  });

  it("reads and changes nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(submit()).rejects.toThrow("REDIRECT:/login");
    expect(mocks.getService).not.toHaveBeenCalled();
  });
});
