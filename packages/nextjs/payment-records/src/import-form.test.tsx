import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LocaleProvider } from "@invoice-builder/nextjs-app-shell/i18n/client";
import type { ImportState } from "./actions";
import { ImportForm } from "./import-form";
import type { ImportView } from "./service";

const csv = "Date,\n2026-01-01,x\n";
const mapState: ImportState = { step: "map", csv, headers: ["Date", ""], mapping: ["date", ""], dateFormat: "DD/MM/YYYY", currency: "SGD" };
const job: ImportState = { step: "job", jobId: "j1" };

function setup(state: ImportState, view: ImportView | null = null, language: "en" | "my" = "en") {
  const action = vi.fn(async () => state);
  const status = vi.fn(async () => view);
  render(
    <LocaleProvider language={language} term="customer">
      <ImportForm action={action} status={status} />
    </LocaleProvider>,
  );
  const input = document.querySelector("input[type=file]");
  if (input) Object.defineProperty(input, "files", { configurable: true, writable: true, value: [] });
  return { action, status };
}

const upload = () => fireEvent.click(screen.getByRole("button", { name: "Upload" }));

beforeAll(() => {
  vi.stubGlobal("DataTransfer", class {
    private list: File[] = [];
    items = { add: (file: File) => this.list.push(file) };
    get files() {
      return this.list;
    }
  });
});

describe("ImportForm steps", () => {
  it("maps columns, date format and currency with labelled selects", async () => {
    setup({ ...mapState, error: "Choose the date column and the amount column." });
    upload();
    expect(await screen.findByRole("heading", { name: "Map columns" })).toBeTruthy();
    for (const name of ["Date", "Column 2", "Date format", "Currency for rows without one"]) {
      expect(screen.getByRole("combobox", { name })).toBeTruthy();
    }
    expect(screen.getByRole("alert").textContent).toContain("amount column");
    expect(screen.getByRole("button", { name: "Import records" })).toBeTruthy();
  });

  it("renders the mapping step without an error", async () => {
    setup(mapState);
    upload();
    await screen.findByRole("heading", { name: "Map columns" });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the server's error on the upload step", async () => {
    setup({ step: "upload", error: "Choose a CSV file to import." });
    upload();
    expect((await screen.findByRole("alert")).textContent).toBe("Choose a CSV file to import.");
  });

  it("turns a non-CSV file away without submitting it", async () => {
    const { action } = setup(undefined);
    const file = new File(["x"], "a.txt", { type: "text/plain" });
    fireEvent.drop(screen.getByRole("button", { name: "CSV file" }), {
      dataTransfer: { files: [file], types: ["Files"], items: [{ kind: "file", type: file.type, getAsFile: () => file }] },
    });
    expect((await screen.findByRole("alert")).textContent).toBe("Choose a CSV file (.csv).");
    upload();
    expect(action).not.toHaveBeenCalled();
  });
});

describe("ImportForm import job", () => {
  it("shows progress while queued", async () => {
    setup(job, { status: "queued" });
    upload();
    expect((await screen.findByRole("status")).textContent).toContain("Importing payment records");
  });

  it("shows the count and every skipped row with its reason", async () => {
    setup(job, { status: "finished", created: 2, skipped: [{ row: 3, reasons: ["A", "B"] }, { row: 5, reasons: ["C"] }] });
    upload();
    expect(await screen.findByRole("heading", { name: "2 records imported" })).toBeTruthy();
    expect(screen.getByText("A; B")).toBeTruthy();
    expect(screen.getByText(/2 rows were not imported/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Go to the review queue" }).getAttribute("href")).toBe("/payment-records");
  });

  it("uses the singular", async () => {
    setup(job, { status: "finished", created: 1, skipped: [{ row: 3, reasons: ["A"] }] });
    upload();
    expect(await screen.findByText("1 record imported")).toBeTruthy();
    expect(screen.getByText(/1 row was not imported/)).toBeTruthy();
  });

  it("counts a finished import without a result as nothing imported", async () => {
    setup(job, { status: "finished" });
    upload();
    expect(await screen.findByText("0 records imported")).toBeTruthy();
    expect(screen.getByText("Every row was imported.")).toBeTruthy();
  });

  it.each([
    [{ status: "failed", failureMessage: "The file could not be read" } as ImportView, "The file could not be read"],
    [null, "The import could not be found."],
  ])("shows a failed or missing import with a fresh start", async (view, message) => {
    setup(job, view);
    upload();
    expect((await screen.findByRole("alert")).textContent).toContain(message);
    expect(screen.getByRole("link", { name: "Start again" }).getAttribute("href")).toBe("/payment-records/import");
  });
});

describe("ImportForm focus", () => {
  const focusOn = (name: string) =>
    waitFor(() => expect(document.activeElement).toBe(screen.getByRole("heading", { name })));

  it("moves to the mapping heading once, and leaves a mapping error to its alert", async () => {
    const { action } = setup(mapState);
    upload();
    await focusOn("Map columns");
    action.mockResolvedValue({ ...mapState, error: "Choose the date column and the amount column." } as ImportState);
    const submit = screen.getByRole("button", { name: "Import records" });
    submit.focus();
    fireEvent.click(submit);
    expect((await screen.findByRole("alert")).textContent).toContain("amount column");
    expect(document.activeElement).toBe(submit);
  });

  it("moves to the result heading when the import finishes", async () => {
    setup(job, { status: "finished", created: 1, skipped: [] });
    upload();
    await focusOn("1 record imported");
  });
});

describe("ImportForm in Burmese", () => {
  const submit = () => fireEvent.click(screen.getByRole("button", { name: "တင်ရန်" }));

  it("maps columns with Burmese labels", async () => {
    setup(mapState, null, "my");
    submit();
    expect(await screen.findByRole("heading", { name: "ကော်လံများ ချိတ်ဆက်ရန်" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "ကော်လံ 2" })).toBeTruthy();
  });

  it("translates the stored reasons of skipped rows", async () => {
    setup(job, { status: "finished", created: 2, skipped: [{ row: 3, reasons: ["Already imported", "The payer is longer than 200 characters"] }] }, "my");
    submit();
    expect(await screen.findByRole("heading", { name: "မှတ်တမ်း 2 ခု ထည့်သွင်းပြီး" })).toBeTruthy();
    expect(screen.getByRole("cell", { name: /ထည့်သွင်းပြီးသား ဖြစ်သည်; ငွေပေးသူအမည်သည် စာလုံး 200/ })).toBeTruthy();
  });

  it("translates a stored failure", async () => {
    setup(job, { status: "failed", failureMessage: "The file could not be read" }, "my");
    submit();
    expect((await screen.findByRole("alert")).textContent).toContain("ဖိုင်ကို ဖတ်၍ မရပါ");
  });
});
