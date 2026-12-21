import { fireEvent, screen } from "@testing-library/react";
import type { ImportState } from "./actions";
import { dropOn, FakeTransfer, map, setup } from "./import-form-support";

describe("ImportForm rejected files", () => {
  beforeEach(() => vi.stubGlobal("DataTransfer", FakeTransfer));
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["wrong type", [new File(["x"], "a.txt", { type: "text/plain" })], "Choose a CSV file (.csv)."],
    ["too large", [new File(["x".repeat(500_001)], "big.csv", { type: "text/csv" })], "The file is larger than 500 KB. Split it into smaller files."],
    ["two files", [new File(["x"], "a.csv", { type: "text/csv" }), new File(["x"], "b.csv", { type: "text/csv" })], "Choose one CSV file."],
  ])("shows an alert for %s and does not submit", async (_, files, message) => {
    const action = vi.fn(async () => map);
    setup(action);
    dropOn(files);
    expect((await screen.findByRole("alert")).textContent).toBe(message);
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(action).not.toHaveBeenCalled();
  });

  it("submits again after a rejected file is replaced by a valid one", async () => {
    const action = vi.fn(async () => map);
    setup(action);
    dropOn([new File(["x"], "a.txt", { type: "text/plain" })]);
    await screen.findByRole("alert");
    dropOn([new File(["Name\n"], "ok.csv", { type: "text/csv" })]);
    expect(await screen.findByText("ok.csv")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect(await screen.findByRole("heading", { name: "Map columns" })).toBeTruthy();
  });

  it("shows one alert: a rejected file replaces the server's earlier error", async () => {
    const action = vi.fn(async () => ({ step: "upload", error: "Choose a CSV file to import." }) as ImportState);
    setup(action);
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Choose a CSV file to import.");
    dropOn([new File(["x"], "a.txt", { type: "text/plain" })]);
    await screen.findByText("Choose a CSV file (.csv).");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
});
