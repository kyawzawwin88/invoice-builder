// @vitest-environment node
import { MAX_IMPORT_BYTES } from "@invoice-builder/nextjs-customer/views";
import { createPaymentRecordActionsFor } from "./actions";

const locale = vi.hoisted(() => ({ language: "en" as "en" | "my" }));
vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => locale.language }));

const service = { startImport: vi.fn(), status: vi.fn() };
const auth = { requireSession: vi.fn() };
const actions = createPaymentRecordActionsFor(async () => service as never, auth as never);
const CSV = "Date,Amount,Memo\n2026-01-01,1,x\n";

function form(entries: Record<string, string | Blob>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(entries)) data.set(name, value);
  return data;
}
const run = (entries: Record<string, string | Blob>) => actions.importPaymentRecords(undefined, form(entries));
const mapped = { step: "import", csv: CSV, "map-0": "date", "map-1": "amount", dateFormat: "YYYY-MM-DD", currency: "SGD" };

beforeEach(() => {
  vi.clearAllMocks();
  locale.language = "en";
  auth.requireSession.mockResolvedValue({ userId: "u1" });
  service.startImport.mockResolvedValue({ ok: true, jobId: "j1" });
});

describe("importPaymentRecords upload step", () => {
  it("does nothing without a session", async () => {
    auth.requireSession.mockRejectedValue(new Error("redirect"));
    await expect(run(mapped)).rejects.toThrow("redirect");
    await expect(actions.paymentImportStatus("j1")).rejects.toThrow("redirect");
    expect(service.startImport).not.toHaveBeenCalled();
    expect(service.status).not.toHaveBeenCalled();
  });

  it.each([
    ["no file", { step: "upload" }, "Choose a CSV file to import."],
    ["an empty file", { step: "upload", file: new File([], "a.csv") }, "Choose a CSV file to import."],
    ["a large file", { step: "upload", file: new File(["x".repeat(MAX_IMPORT_BYTES + 1)], "a.csv") }, "larger than 500 KB"],
    ["no posted text", { step: "import" }, "at least one payment row"],
  ])("turns away %s", async (_name, entries, message) => {
    expect(await run(entries)).toEqual({ step: "upload", error: expect.stringContaining(message) });
  });

  it("offers the mapping step with suggested columns", async () => {
    expect(await run({ step: "upload", file: new File([CSV], "a.csv") })).toEqual({
      step: "map", csv: CSV, headers: ["Date", "Amount", "Memo"], mapping: ["date", "amount", ""], dateFormat: "", currency: "",
    });
  });

});

describe("importPaymentRecords mapping step", () => {
  it("keeps the choices when the mapping is incomplete", async () => {
    expect(await run({ ...mapped, "map-1": "" })).toMatchObject({
      step: "map", mapping: ["date", "", ""], dateFormat: "YYYY-MM-DD", currency: "SGD",
      error: "Choose the date column and the amount column.",
    });
  });

  it.each([["dateFormat"], ["currency"]])("requires a chosen %s", async (name) => {
    expect(await run({ ...mapped, [name]: "bogus" })).toMatchObject({
      step: "map", [name]: "", error: "Choose the date format and the currency of the file.",
    });
    expect(service.startImport).not.toHaveBeenCalled();
  });

  it("starts the import for the signed-in user", async () => {
    expect(await run(mapped)).toEqual({ step: "job", jobId: "j1" });
    expect(service.startImport).toHaveBeenCalledWith("u1", CSV, ["date", "amount", ""], { dateFormat: "YYYY-MM-DD", currency: "SGD" });
  });

  it("shows why the import could not start", async () => {
    service.startImport.mockResolvedValue({ ok: false, error: "nope" });
    expect(await run(mapped)).toMatchObject({ step: "map", error: "nope" });
  });

  it("keeps the mapping step with a fixed message when the database cannot be reached", async () => {
    const offline = createPaymentRecordActionsFor(async () => Promise.reject(new Error("secret")), auth as never);
    expect(await offline.importPaymentRecords(undefined, form(mapped))).toMatchObject({
      step: "map", dateFormat: "YYYY-MM-DD", currency: "SGD", error: "The import could not be started. Try again.",
    });
  });

});

describe("payment record action wiring", () => {
  it("reads only the user's own import status", async () => {
    service.status.mockResolvedValue({ status: "queued" });
    expect(await actions.paymentImportStatus("j9")).toEqual({ status: "queued" });
    expect(service.status).toHaveBeenCalledWith("u1", "j9");
  });

  it("uses the shared auth by default", () => {
    expect(createPaymentRecordActionsFor(async () => service as never)).toHaveProperty("importPaymentRecords");
  });
});

describe("payment record action errors in Burmese", () => {
  beforeEach(() => {
    locale.language = "my";
  });

  it.each([
    ["no file", { step: "upload" }, "CSV ဖိုင်တစ်ခု ရွေးပါ"],
    ["an empty text", { step: "import" }, "ငွေပေးချေမှုအတန်း"],
    ["a missing column", { ...mapped, "map-1": "" }, "ငွေပမာဏကော်လံ"],
    ["a column mapped twice", { ...mapped, "map-1": "date" }, "ကော်လံတစ်ခုတည်း"],
  ])("translates the error for %s", async (_name, entries, message) => {
    expect(await run(entries)).toMatchObject({ error: expect.stringContaining(message) });
  });

  it("translates why the service could not start", async () => {
    service.startImport.mockResolvedValue({ ok: false, error: "The import could not be started. Try again." });
    expect(await run(mapped)).toMatchObject({ error: "ထည့်သွင်းခြင်းကို မစတင်နိုင်ပါ။ ထပ်ကြိုးစားပါ။" });
  });
});
