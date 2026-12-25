import { createCustomerActions } from "./actions";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  csvJobs: {},
  service: { saveNote: vi.fn(), removeNote: vi.fn(), addTag: vi.fn(), removeTag: vi.fn() },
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

const { saveNote, removeNote, addTag, removeTag } = createCustomerActions(async () => mocks.service as never, async () => mocks.csvJobs as never, "customer");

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

describe("saveNote", () => {
  it("adds a note for the signed-in user and clears the field", async () => {
    mocks.service.saveNote.mockResolvedValue({ ok: true });
    expect(await saveNote("cust", undefined, form({ text: "hi" }))).toEqual({ saved: true, value: "" });
    expect(mocks.service.saveNote).toHaveBeenCalledWith("u1", "cust", null, "hi");
  });

  it("edits the named note and keeps its text shown", async () => {
    mocks.service.saveNote.mockResolvedValue({ ok: true });
    expect(await saveNote("cust", undefined, form({ text: "new", noteId: "n1" }))).toEqual({
      saved: true,
      value: "new",
    });
    expect(mocks.service.saveNote).toHaveBeenCalledWith("u1", "cust", "n1", "new");
  });

  it("returns the error with the entered text", async () => {
    mocks.service.saveNote.mockResolvedValue({ ok: false, error: { key: "noteRequired" } });
    expect(await saveNote("cust", undefined, form({ text: " " }))).toEqual({
      error: "Note is required",
      value: " ",
    });
  });

  it("is not found for a customer or note the user does not own", async () => {
    mocks.service.saveNote.mockResolvedValue({ ok: false, notFound: true });
    await expect(saveNote("cust", undefined, form({ text: "x" }))).rejects.toThrow("NOT_FOUND");
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(saveNote("cust", undefined, form({ text: "x" }))).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.saveNote).not.toHaveBeenCalled();
  });
});

describe("removeNote", () => {
  it("removes and returns to the customer", async () => {
    mocks.service.removeNote.mockResolvedValue({ ok: true });
    await expect(removeNote("cust", "n1")).rejects.toThrow("REDIRECT:/customers/cust");
    expect(mocks.service.removeNote).toHaveBeenCalledWith("u1", "cust", "n1");
  });

  it("flags a conflict and is not found for a missing note", async () => {
    mocks.service.removeNote.mockResolvedValue({ ok: false, error: { key: "conflict" } });
    await expect(removeNote("cust", "n1")).rejects.toThrow("REDIRECT:/customers/cust?notes=conflict");
    mocks.service.removeNote.mockResolvedValue({ ok: false, notFound: true });
    await expect(removeNote("cust", "n1")).rejects.toThrow("NOT_FOUND");
  });
});

describe("addTag", () => {
  it("adds a tag and clears the field", async () => {
    mocks.service.addTag.mockResolvedValue({ ok: true });
    expect(await addTag("cust", undefined, form({ tag: "VIP" }))).toEqual({ saved: true, value: "" });
    expect(mocks.service.addTag).toHaveBeenCalledWith("u1", "cust", "VIP");
  });

  it("returns the error with the entered tag", async () => {
    mocks.service.addTag.mockResolvedValue({ ok: false, error: { key: "duplicateTag" } });
    expect(await addTag("cust", undefined, form({ tag: "vip" }))).toEqual({ error: "This customer already has that tag", value: "vip" });
  });

  it("is not found for a customer the user does not own", async () => {
    mocks.service.addTag.mockResolvedValue({ ok: false, notFound: true });
    await expect(addTag("cust", undefined, form({ tag: "x" }))).rejects.toThrow("NOT_FOUND");
  });
});

describe("removeTag", () => {
  it("removes and returns to the customer", async () => {
    mocks.service.removeTag.mockResolvedValue({ ok: true });
    await expect(removeTag("cust", "VIP")).rejects.toThrow("REDIRECT:/customers/cust");
    expect(mocks.service.removeTag).toHaveBeenCalledWith("u1", "cust", "VIP");
  });

  it("flags a conflict", async () => {
    mocks.service.removeTag.mockResolvedValue({ ok: false, error: { key: "conflict" } });
    await expect(removeTag("cust", "VIP")).rejects.toThrow("REDIRECT:/customers/cust?tags=conflict");
  });
});
