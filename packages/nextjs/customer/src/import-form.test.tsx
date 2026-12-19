import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ImportState } from "./actions";
import { ImportForm } from "./import-form";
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

function setup(action: (state: ImportState, data: FormData) => Promise<ImportState>) {
  render(<ImportForm action={action} />);
}

describe("ImportForm", () => {
  it("starts with a file upload and shows the previous error", async () => {
    const action = vi.fn(async () => ({ step: "upload", error: "Choose a CSV file to import." }) as const);
    setup(action);
    expect(screen.getByLabelText("CSV file").getAttribute("accept")).toContain(".csv");
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Choose a CSV file to import.");
    expect((action.mock.calls[0] as unknown as [unknown, FormData])[1].get("step")).toBe("upload");
  });

  it("maps columns and sends the mapping with the file text", async () => {
    const action = vi.fn(async (state: ImportState) => (state === undefined ? map : { step: "upload", error: "x" } as const));
    setup(action);
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect(await screen.findByRole("heading", { name: "Map columns" })).toBeTruthy();
    expect((screen.getByLabelText("Name") as HTMLSelectElement).value).toBe("name");
    expect(screen.getByLabelText("Column 2")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Column 2"), { target: { value: "taxId" } });
    fireEvent.click(screen.getByRole("button", { name: "Preview import" }));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
    const sent = (action.mock.calls[1] as unknown as [unknown, FormData])[1];
    expect(sent.get("step")).toBe("preview");
    expect(sent.get("csv")).toBe(map && "csv" in map ? map.csv : "");
    expect(sent.get("map-0")).toBe("name");
    expect(sent.get("map-1")).toBe("taxId");
  });

  it("shows a mapping error", async () => {
    setup(async () => ({ ...(map as object), error: "Map each customer field to one column only." }) as ImportState);
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect((await screen.findByRole("alert")).textContent).toContain("one column only");
  });

  const preview: ImportState = {
    step: "preview",
    csv: "c",
    headers: ["Name"],
    mapping: ["name"],
    rows: [row(2, "valid"), row(3, "invalid", ["Name is required"], ""), row(4, "duplicate", ["Already there"])],
  };

  it("previews valid, invalid, and duplicate rows and imports only on confirmation", async () => {
    const action = vi.fn(async (state: ImportState) => (state === undefined ? preview : ({ step: "done", created: 1, skipped: [] } satisfies ImportState)));
    setup(action);
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect((await screen.findByRole("status")).textContent).toContain("1 valid, 1 invalid, 1 duplicate");
    expect(screen.getByText("(no name)")).toBeTruthy();
    expect(screen.getByText("Already there")).toBeTruthy();
    expect(screen.getByText("Invalid")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Import 1 customer" }));
    expect((await screen.findByRole("heading", { name: "1 customer imported" })).textContent).toBeTruthy();
    expect(screen.getByText("Every row was imported.")).toBeTruthy();
    const sent = (action.mock.calls[1] as unknown as [unknown, FormData])[1];
    expect(sent.get("step")).toBe("import");
    expect(sent.get("map-0")).toBe("name");
  });

  it("disables the import when no row is valid and can go back to the mapping", async () => {
    const none: ImportState = { ...(preview as object), rows: [row(2, "duplicate", ["d"])] } as ImportState;
    const action = vi.fn(async (state: ImportState) => (state === undefined ? none : map));
    setup(action);
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    const button = await screen.findByRole("button", { name: "Import 0 customers" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Change mapping" }));
    expect(await screen.findByRole("heading", { name: "Map columns" })).toBeTruthy();
    expect((action.mock.calls[1] as unknown as [unknown, FormData])[1].get("step")).toBe("back");
  });

  it("lists each skipped row with its reason and offers the report as a CSV download", async () => {
    const done: ImportState = {
      step: "done",
      created: 2,
      skipped: [row(3, "invalid", ["Name is required"], ""), row(5, "duplicate", ["Already there"])],
    };
    setup(async () => done);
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
    setup(async () => ({ step: "done", created: 0, skipped: [row(2, "duplicate", ["d"])] }));
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect(await screen.findByText(/1 row was not imported/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "0 customers imported" })).toBeTruthy();
  });
});
