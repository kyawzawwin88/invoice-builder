import { createInvoiceActions } from "./actions";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  reversePayment: vi.fn(),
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

const { reversePayment } = createInvoiceActions(mocks.getService, false, "customer");

function submit(fields: Record<string, string> = { payment: "key", reason: "Mistake" }) {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => data.set(name, value));
  return reversePayment("abc", undefined, data);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1" });
  mocks.getService.mockResolvedValue({ reversePayment: mocks.reversePayment });
});

describe("reversePayment action", () => {
  it("reverses for the signed-in user and re-renders the page", async () => {
    mocks.reversePayment.mockResolvedValue({ ok: true });
    await expect(submit()).resolves.toEqual({ reversed: true });
    expect(mocks.reversePayment).toHaveBeenCalledWith("u1", "abc", "key", "Mistake");
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("passes empty text for missing fields", async () => {
    mocks.reversePayment.mockResolvedValue({ ok: true });
    await submit({});
    expect(mocks.reversePayment).toHaveBeenCalledWith("u1", "abc", "", "");
  });

  it("says the payment was already reversed and re-renders", async () => {
    mocks.reversePayment.mockResolvedValue({ ok: false, reason: "already-reversed" });
    await expect(submit()).resolves.toEqual({ refused: "already-reversed" });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("returns a reason error for its payment without re-rendering", async () => {
    mocks.reversePayment.mockResolvedValue({ ok: false, reason: "invalid", error: "reasonRequired" });
    await expect(submit()).resolves.toEqual({ error: "Reason is required", payment: "key" });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("is not found for an invoice or payment the user does not have", async () => {
    mocks.reversePayment.mockResolvedValue({ ok: false, reason: "not-found" });
    await expect(submit()).rejects.toThrow("NOT_FOUND");
  });

  it("reports a failure without leaking it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.reversePayment.mockRejectedValue(new Error("down"));
    await expect(submit()).resolves.toEqual({ refused: "failed" });
    log.mockRestore();
  });

  it("reads and changes nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(submit()).rejects.toThrow("REDIRECT:/login");
    expect(mocks.getService).not.toHaveBeenCalled();
  });
});
