import { createStatementActions } from "./actions";

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  requireSession: vi.fn(),
  service: { generate: vi.fn(), retry: vi.fn(), send: vi.fn() },
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: mocks.requireSession }),
}));

const getService = async () => mocks.service as never;
const actions = createStatementActions(getService);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1", email: "ada@example.com" });
});

describe.each([
  ["generateStatement", "generate"],
  ["retryStatement", "retry"],
  ["sendStatement", "send"],
] as const)("%s", (name, method) => {
  it("acts for the signed-in user on the lowercase customer id and refreshes the page", async () => {
    mocks.service[method].mockResolvedValue({ ok: true });
    await expect(actions[name]("ABC123")).resolves.toBeUndefined();
    expect(mocks.service[method]).toHaveBeenCalledWith("u1", "abc123");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/customers/ABC123");
  });

  it("returns the failure so the user sees it, and still refreshes to show the stored state", async () => {
    mocks.service[method].mockResolvedValue({ ok: false, error: "It failed" });
    await expect(actions[name]("abc")).resolves.toEqual({ error: "It failed" });
    expect(mocks.revalidatePath).toHaveBeenCalledOnce();
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(actions[name]("abc")).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service[method]).not.toHaveBeenCalled();
  });
});

it("accepts an injected auth", async () => {
  const requireSession = vi.fn().mockResolvedValue({ userId: "u9" });
  mocks.service.generate.mockResolvedValue({ ok: true });
  await createStatementActions(getService, { requireSession } as never).generateStatement("x");
  expect(mocks.service.generate).toHaveBeenCalledWith("u9", "x");
});
