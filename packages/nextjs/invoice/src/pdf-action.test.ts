import { createInvoicePdfActions } from "./pdf-action";

const mocks = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));

const request = vi.fn();
const auth = { requireSession: vi.fn() };
const actions = createInvoicePdfActions(async () => ({ request }) as never, auth as never, "customer");

beforeEach(() => {
  vi.clearAllMocks();
  auth.requireSession.mockResolvedValue({ userId: "u1" });
});

describe("requestInvoicePdf", () => {
  it("requests the signed-in user's PDF and re-renders the page", async () => {
    request.mockResolvedValue({ ok: true });
    expect(await actions.requestInvoicePdf("i1")).toBeUndefined();
    expect(request).toHaveBeenCalledWith("u1", "i1");
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("returns the refusal in words", async () => {
    request.mockResolvedValue({ ok: false, error: "pdfVoid" });
    expect(await actions.requestInvoicePdf("i1")).toEqual({ error: "A void invoice has no PDF." });
  });

  it("hides what went wrong", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    request.mockRejectedValue(new Error("MongoServerError: secret"));
    expect(await actions.requestInvoicePdf("i1")).toEqual({ error: "The PDF could not be requested. Try again." });
  });

  it("does nothing without a session", async () => {
    auth.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(actions.requestInvoicePdf("i1")).rejects.toThrow("REDIRECT:/login");
    expect(request).not.toHaveBeenCalled();
  });
});
