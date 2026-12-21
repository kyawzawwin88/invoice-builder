import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { chooseOption, selectInput } from "@invoice-builder/nextjs-app-shell/vitest-select";
import type { ImportState } from "./actions";
import { ImportForm } from "./import-form";
import type { CsvJobView } from "./csv-job-service";
import type { ImportRow } from "./import";

const row = (n: number, status: ImportRow["status"], reasons: string[] = [], name = `C${n}`): ImportRow => ({
  row: n,
  name,
  billingEmail: "",
  status,
  reasons,
});

const map: ImportState = {
  step: "map",
  csv: "Name,Other\nAcme,x\n",
  headers: ["Name", ""],
  mapping: ["name", ""],
};

function setup(
  action: (state: ImportState, data: FormData) => Promise<ImportState>,
  status: (jobId: string) => Promise<CsvJobView | null> = vi.fn(async () => null),
) {
  render(<ImportForm action={action} status={status} />);
}

const job: ImportState = { step: "job", jobId: "j1" };
const view = (overrides: Partial<CsvJobView>): CsvJobView => ({ id: "j1", kind: "import", status: "queued", ...overrides });

describe("ImportForm", () => {
  it("starts with a file upload and shows the previous error", async () => {
    const action = vi.fn(async () => ({ step: "upload", error: "Choose a CSV file to import." }) as const);
    setup(action);
    expect(screen.getByLabelText("CSV file").getAttribute("accept")).toContain(".csv");
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Choose a CSV file to import.");
    expect((action.mock.calls[0] as unknown as [unknown, FormData])[1].get("step")).toBe("upload");
  });

  it("offers the sample CSV as a download named customers-sample.csv", () => {
    setup(vi.fn(async () => undefined as unknown as ImportState));
    const link = screen.getByRole("link", { name: "Download sample CSV" });
    expect(link.getAttribute("download")).toBe("customers-sample.csv");
    expect(link.getAttribute("href")).toContain("data:text/csv");
  });

  it("maps columns and starts the import with the mapping and the file text", async () => {
    const action = vi.fn(async (state: ImportState) => (state === undefined ? map : { step: "upload", error: "x" } as const));
    setup(action);
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect(await screen.findByRole("heading", { name: "Map columns" })).toBeTruthy();
    expect(selectInput("Name").value).toBe("name");
    expect(screen.getByLabelText("Column 2")).toBeTruthy();
    await chooseOption("Column 2", "Tax ID");
    fireEvent.click(screen.getByRole("button", { name: "Import customers" }));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
    const sent = (action.mock.calls[1] as unknown as [unknown, FormData])[1];
    expect(sent.get("step")).toBe("import");
    expect(sent.get("csv")).toBe(map && "csv" in map ? map.csv : "");
    expect(sent.get("map-0")).toBe("name");
    expect(sent.get("map-1")).toBe("taxId");
  });

  it("shows a mapping error", async () => {
    setup(async () => ({ ...(map as object), error: "Map each customer field to one column only." }) as ImportState);
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect((await screen.findByRole("alert")).textContent).toContain("one column only");
  });

  it("lists each skipped row with its reason and offers the report as a CSV download", async () => {
    const skipped = [row(3, "invalid", ["Name is required"], ""), row(5, "duplicate", ["Already there"])];
    setup(async () => job, async () => view({ status: "finished", created: 2, skipped }));
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect((await screen.findByRole("heading", { name: "2 customers imported" })).textContent).toBeTruthy();
    expect(screen.getByText(/2 rows were not imported/)).toBeTruthy();
    expect(screen.getByText("Name is required")).toBeTruthy();
    const link = screen.getByRole("link", { name: /Download the error report/ });
    expect(link.getAttribute("download")).toBe("customer-import-errors.csv");
    expect(decodeURIComponent((link.getAttribute("href") ?? "").split(",")[1])).toBe(
      "row,reason\r\n3,Name is required\r\n5,Already there\r\n",
    );
    expect(screen.getByRole("link", { name: "Back to customers" }).getAttribute("href")).toBe("/customers");
  });

  it("uses the singular when one row was skipped", async () => {
    setup(async () => job, async () => view({ status: "finished", created: 0, skipped: [row(2, "duplicate", ["d"])] }));
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect(await screen.findByText(/1 row was not imported/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "0 customers imported" })).toBeTruthy();
  });

  it("shows progress while the worker is busy, then the result", async () => {
    const status = vi
      .fn<(jobId: string) => Promise<CsvJobView | null>>()
      .mockResolvedValueOnce(view({ status: "queued" }))
      .mockResolvedValue(view({ status: "finished", created: 1, skipped: [] }));
    setup(async () => job, status);
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect((await screen.findByRole("status")).textContent).toContain("Importing customers");
    expect(await screen.findByRole("heading", { name: "1 customer imported" }, { timeout: 4000 })).toBeTruthy();
    expect(status).toHaveBeenCalledWith("j1");
  });

  it("counts a finished job without a result as nothing imported", async () => {
    setup(async () => job, async () => view({ status: "finished" }));
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect(await screen.findByRole("heading", { name: "0 customers imported" })).toBeTruthy();
    expect(screen.getByText("Every row was imported.")).toBeTruthy();
  });

  it("shows why a job failed and offers a fresh start", async () => {
    setup(async () => job, async () => view({ status: "failed", failureMessage: "The file could not be read" }));
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect((await screen.findByRole("alert")).textContent).toContain("The file could not be read");
    expect(screen.getByRole("link", { name: "Start again" }).getAttribute("href")).toBe("/customers/import");
  });

  it("says so when the job cannot be found", async () => {
    setup(async () => job, async () => null);
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect((await screen.findByRole("alert")).textContent).toContain("could not be found");
  });
});
