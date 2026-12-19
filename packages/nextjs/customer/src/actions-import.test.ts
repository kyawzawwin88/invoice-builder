import { createCustomerActions } from "./actions";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  service: { previewImport: vi.fn(), importCustomers: vi.fn() },
}));

vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: mocks.requireSession }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), notFound: vi.fn() }));

const { importCustomers } = createCustomerActions(async () => mocks.service as never);

const CSV = "Name,Billing email\nAcme,a@acme.test\n";

function form(entries: Record<string, string | File>) {
  const data = new FormData();
  Object.entries(entries).forEach(([key, value]) => data.set(key, value));
  return data;
}

const posted = (step: string, extra: Record<string, string> = {}) =>
  form({ step, csv: CSV, "map-0": "name", "map-1": "billingEmail", ...extra });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1", email: "a@b.co" });
});

describe("importCustomers upload", () => {
  it("reads the file and suggests a mapping from its headers", async () => {
    const file = new File([CSV], "customers.csv", { type: "text/csv" });
    expect(await importCustomers(undefined, form({ step: "upload", file }))).toEqual({
      step: "map",
      csv: CSV,
      headers: ["Name", "Billing email"],
      mapping: ["name", "billingEmail"],
    });
    expect(mocks.service.previewImport).not.toHaveBeenCalled();
  });

  it.each([
    ["no file", form({ step: "upload" })],
    ["an empty file", form({ step: "upload", file: new File([], "empty.csv") })],
  ])("asks for a file when there is %s", async (_name, data) => {
    expect(await importCustomers(undefined, data)).toEqual({
      step: "upload",
      error: "Choose a CSV file to import.",
    });
  });

  it("reports an unreadable file", async () => {
    const file = new File(["name\n"], "customers.csv");
    expect(await importCustomers(undefined, form({ step: "upload", file }))).toMatchObject({
      step: "upload",
      error: expect.stringContaining("at least one customer row"),
    });
  });

  it("requires a session before reading anything", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(importCustomers(undefined, form({ step: "upload" }))).rejects.toThrow("REDIRECT:/login");
  });
});

describe("importCustomers preview and import", () => {
  const rows = [{ row: 2, name: "Acme", billingEmail: "a@acme.test", status: "valid", reasons: [] }];

  it("previews with the mapped rows for the signed-in user and saves nothing", async () => {
    mocks.service.previewImport.mockResolvedValue(rows);
    const state = await importCustomers(undefined, posted("preview"));
    expect(mocks.service.previewImport).toHaveBeenCalledWith("u1", [
      expect.objectContaining({ name: "Acme", billingEmail: "a@acme.test" }),
    ]);
    expect(mocks.service.importCustomers).not.toHaveBeenCalled();
    expect(state).toEqual({
      step: "preview",
      csv: CSV,
      headers: ["Name", "Billing email"],
      mapping: ["name", "billingEmail"],
      rows,
    });
  });

  it("imports and keeps only the skipped rows for the report", async () => {
    const skipped = { row: 3, name: "", billingEmail: "", status: "invalid", reasons: ["Name is required"] };
    mocks.service.importCustomers.mockResolvedValue({ created: 1, rows: [...rows, skipped] });
    expect(await importCustomers(undefined, posted("import"))).toEqual({
      step: "done",
      created: 1,
      skipped: [skipped],
    });
    expect(mocks.service.importCustomers).toHaveBeenCalledWith("u1", expect.any(Array));
  });

  it("goes back to the mapping the user chose", async () => {
    expect(await importCustomers(undefined, posted("back", { "map-1": "" }))).toEqual({
      step: "map",
      csv: CSV,
      headers: ["Name", "Billing email"],
      mapping: ["name", ""],
    });
  });

  it("asks again when two columns share a field", async () => {
    expect(await importCustomers(undefined, posted("preview", { "map-1": "name" }))).toMatchObject({
      step: "map",
      mapping: ["name", "billingEmail"],
      error: "Map each customer field to one column only.",
    });
    expect(mocks.service.previewImport).not.toHaveBeenCalled();
  });

  it("restarts when the carried file is missing or no longer valid", async () => {
    expect(await importCustomers(undefined, form({ step: "import" }))).toMatchObject({ step: "upload" });
    expect(mocks.service.importCustomers).not.toHaveBeenCalled();
  });
});
