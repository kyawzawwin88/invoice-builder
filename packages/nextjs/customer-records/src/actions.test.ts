import { createRecordActions } from "./actions";
import { CONTRACT, PROJECT } from "./definition";
import { refused } from "./problem";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  revalidatePath: vi.fn(),
  service: { save: vi.fn(), remove: vi.fn() },
}));

const language = vi.hoisted(() => ({ value: "en" }));

vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => language.value }));
vi.mock("@invoice-builder/nextjs-auth", () => ({ createAuth: () => ({ requireSession: mocks.requireSession }) }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

const { saveRecord, removeRecord } = createRecordActions([CONTRACT], async () => mocks.service as never, "customer");

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  language.value = "en";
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
    mocks.service.save.mockResolvedValue(refused({ key: "required", values: { field: "Title" } }));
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

describe("saveRecord in Burmese for a client app", () => {
  const actions = createRecordActions([PROJECT], async () => mocks.service as never, "client");

  it.each([
    [{ key: "required", values: { field: "Name" } }, "အမည် ဖြည့်ရန် လိုအပ်ပါသည်"],
    [{ key: "choose", values: { field: "status" } }, "စာရင်းထဲမှ အခြေအနေ ကို ရွေးပါ"],
    [{ key: "reference", values: { field: "contract" } }, "ဤ ကလိုင်းယင့် ၏ စာချုပ် များထဲမှ တစ်ခုကို ရွေးပါ"],
    [{ key: "gone", values: { noun: "project" } }, "ထို ပရောဂျက် မရှိတော့ပါ"],
    [{ key: "tooLong", values: { field: "Name", max: 200 } }, "အမည် သည် အများဆုံး စာလုံး 200 လုံးသာ ဖြစ်ရပါမည်"],
    [{ key: "notYours" }, "သင်၏ ကလိုင်းယင့် များထဲမှ တစ်ဦးကို ရွေးပါ"],
  ] as const)("words %j", async (problem, shown) => {
    language.value = "my";
    mocks.service.save.mockResolvedValue(refused(problem));
    expect((await actions.saveRecord("c1", "project", {}, form({}))).error).toBe(shown);
  });

  it("names a client in English", async () => {
    mocks.service.save.mockResolvedValue(refused({ key: "notYours" }));
    expect((await actions.saveRecord("c1", "project", {}, form({}))).error).toBe("Choose one of your clients");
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
