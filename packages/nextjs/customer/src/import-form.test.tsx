import { fireEvent, screen } from "@testing-library/react";
import type { CsvJobView } from "./csv-job-service";
import { job, row, setup, view } from "./import-form-support";

describe("ImportForm import job", () => {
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
