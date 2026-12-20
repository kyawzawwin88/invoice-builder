import { createRecordActions } from "./actions";
import { CONTRACT } from "./definition";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  revalidatePath: vi.fn(),
  service: { save: vi.fn(), remove: vi.fn() },
}));

vi.mock("@invoice-builder/nextjs-auth", () => ({ createAuth: () => ({ requireSession: mocks.requireSession }) }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

const { saveRecord, removeRecord } = createRecordActions([CONTRACT], async () => mocks.service as never);

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1" });
});

describe("saveRecord", () => {
  it("adds for the signed-in user and refreshes the customer page", async () => {
    mocks.service.save.mockResolvedValue({ ok: true });
    expect(await saveRecord("c1", "contract", {}, form({ title: " MSA " }))).toEqual({ saved: true });
    expect(mocks.service.save).toHaveBeenCalledWith("u1", "c1", "contract", null, expect.objectContaining({ title: "MSA" }));
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/customers/c1");
  });

  it("edits when the form carries a record id", async () => {
    mocks.service.save.mockResolvedValue({ ok: true });
    await saveRecord("c1", "contract", {}, form({ recordId: "r1" }));
    expect(mocks.service.save.mock.calls[0][3]).toBe("r1");
  });

  it("returns the error and the typed values when refused", async () => {
    mocks.service.save.mockResolvedValue({ ok: false, error: "Title is required" });
    const state = await saveRecord("c1", "contract", {}, form({ reference: "R" }));
    expect(state.error).toBe("Title is required");
    expect(state.values?.reference).toBe("R");
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses an unknown kind without calling the service", async () => {
    expect(await saveRecord("c1", "placement", {}, form({}))).toEqual({ error: "Unknown record type" });
    expect(mocks.service.save).not.toHaveBeenCalled();
  });
});

describe("removeRecord", () => {
  it("removes for the signed-in user and refreshes the page", async () => {
    mocks.service.remove.mockResolvedValue(true);
    await removeRecord("c1", "contract", "r1");
    expect(mocks.service.remove).toHaveBeenCalledWith("u1", "c1", "contract", "r1");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/customers/c1");
  });
});
