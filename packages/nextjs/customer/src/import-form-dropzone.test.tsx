import { fireEvent, screen } from "@testing-library/react";
import type { ImportState } from "./actions";
import { dropOn, FakeTransfer, map, setup } from "./import-form-support";

describe("ImportForm upload step", () => {
  beforeEach(() => vi.stubGlobal("DataTransfer", FakeTransfer));
  afterEach(() => vi.unstubAllGlobals());

  it("takes a dropped CSV, submits it with the upload step, and reaches column mapping", async () => {
    const action = vi.fn(async () => map);
    setup(action);
    const input = document.querySelector("input[type=file]") as HTMLInputElement;
    const file = new File(["Name\nAcme\n"], "customers.csv", { type: "text/csv" });
    dropOn([file]);
    expect(await screen.findByText("customers.csv")).toBeTruthy();
    expect(Array.from(input.files ?? [])).toEqual([file]);
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect(await screen.findByRole("heading", { name: "Map columns" })).toBeTruthy();
    expect((action.mock.calls[0] as unknown as [unknown, FormData])[1].get("step")).toBe("upload");
  });

  it("starts with a file upload and shows the previous error", async () => {
    const action = vi.fn(async () => ({ step: "upload", error: "Choose a CSV file to import." }) as const);
    setup(action);
    expect(screen.getByRole("button", { name: "CSV file" }).getAttribute("aria-describedby")).toBe("import-help");
    expect(document.querySelector("input[type=file]")?.getAttribute("accept")).toContain(".csv");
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
});
