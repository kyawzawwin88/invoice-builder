import { POST } from "./route";

const mocks = vi.hoisted(() => ({ requireSession: vi.fn(), runDue: vi.fn() }));

vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: mocks.requireSession }),
}));
vi.mock("../../../../domains/recurring-invoicing/runtime", () => ({
  createRecurringService: () => ({ runDue: mocks.runDue }),
}));

describe("POST /api/autopay/run", () => {
  it("runs the signed-in user's due autopay charges and returns the summary", async () => {
    mocks.requireSession.mockResolvedValue({ userId: "u1" });
    mocks.runDue.mockResolvedValue({ succeeded: 2, failed: 0, skipped: 0, pending: 0, draftsCreated: 2, draftsFailed: 0 });
    const response = await POST();
    expect(mocks.runDue).toHaveBeenCalledWith("u1");
    expect(await response.json()).toEqual({ succeeded: 2, failed: 0, skipped: 0, pending: 0, draftsCreated: 2, draftsFailed: 0 });
  });

  it("charges nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(POST()).rejects.toThrow("/login");
    expect(mocks.runDue).not.toHaveBeenCalled();
  });
});
