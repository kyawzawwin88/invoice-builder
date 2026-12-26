import { createCustomerActions } from "./actions";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  csvJobs: { startImport: vi.fn(), status: vi.fn() },
}));

vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => "en" }));
vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: mocks.requireSession }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), notFound: vi.fn() }));

const { importCustomers, csvJobStatus } = createCustomerActions(
  async () => ({}) as never,
  async () => mocks.csvJobs as never,
  "customer",
);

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
    const file = new File(['"name'], "customers.csv");
    expect(await importCustomers(undefined, form({ step: "upload", file }))).toMatchObject({
      step: "upload",
      error: expect.stringContaining("never closed"),
    });
  });

  it("counts the 500 KB limit in UTF-8 bytes: 250,001 two-byte characters are over it", async () => {
    const text = `Name\n${"é".repeat(250_001)}\n`;
    expect(text.length).toBeLessThan(500_000);
    const file = new File([text], "customers.csv");
    const error = expect.stringContaining("larger than 500 KB");
    expect(await importCustomers(undefined, form({ step: "upload", file }))).toMatchObject({ step: "upload", error });
    expect(await importCustomers(undefined, form({ step: "import", csv: text, "map-0": "name" }))).toMatchObject({
      step: "upload",
      error,
    });
    expect(mocks.csvJobs.startImport).not.toHaveBeenCalled();
  });

  it("requires a session before reading anything", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(importCustomers(undefined, form({ step: "upload" }))).rejects.toThrow("REDIRECT:/login");
  });
});

describe("importCustomers mapping and import", () => {
  it("hands the import to a background job for the signed-in user", async () => {
    mocks.csvJobs.startImport.mockResolvedValue({ ok: true, jobId: "j1" });
    expect(await importCustomers(undefined, posted("import"))).toEqual({ step: "job", jobId: "j1" });
    expect(mocks.csvJobs.startImport).toHaveBeenCalledWith("u1", CSV, ["name", "billingEmail"]);
  });

  it("goes back to the mapping with the reason when the job cannot be started", async () => {
    mocks.csvJobs.startImport.mockResolvedValue({ ok: false, error: "The job could not be queued. Try again." });
    expect(await importCustomers(undefined, posted("import"))).toEqual({
      step: "map",
      csv: CSV,
      headers: ["Name", "Billing email"],
      mapping: ["name", "billingEmail"],
      error: "The job could not be queued. Try again.",
    });
  });

  it("asks again when two columns share a field", async () => {
    expect(await importCustomers(undefined, posted("import", { "map-1": "name" }))).toMatchObject({
      step: "map",
      mapping: ["name", "billingEmail"],
      error: "Map each customer field to one column only.",
    });
  });

  it("restarts when the carried file is missing or no longer valid", async () => {
    expect(await importCustomers(undefined, form({ step: "import" }))).toMatchObject({ step: "upload" });
    expect(mocks.csvJobs.startImport).not.toHaveBeenCalled();
  });
});

describe("csvJobStatus", () => {
  it("reads one of the signed-in user's jobs", async () => {
    mocks.csvJobs.status.mockResolvedValue({ id: "j1", kind: "import", status: "finished", created: 2 });
    expect(await csvJobStatus("j1")).toEqual({ id: "j1", kind: "import", status: "finished", created: 2 });
    expect(mocks.csvJobs.status).toHaveBeenCalledWith("u1", "j1");
  });

  it("answers null for a job the user does not have", async () => {
    mocks.csvJobs.status.mockResolvedValue(null);
    expect(await csvJobStatus("other")).toBeNull();
  });

  it("requires a session before reading anything", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(csvJobStatus("j1")).rejects.toThrow("REDIRECT:/login");
    expect(mocks.csvJobs.status).not.toHaveBeenCalled();
  });
});
