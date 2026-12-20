import { ActionToolbar } from "@invoice-builder/nextjs-app-shell";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { CsvJobView, StartResult } from "./csv-job-service";
import { ExportCustomers } from "./export-customers";

const query = { q: "acme", sort: "name", dir: "asc", archived: false, tag: "" } as const;
const finished: CsvJobView = { id: "j1", kind: "export", status: "finished", csvBase64: btoa("Name\r\n") };

function setup(start: (search: string) => Promise<StartResult>, status: (id: string) => Promise<CsvJobView | null>) {
  render(
    <ActionToolbar label="Customers actions">
      <ExportCustomers start={start} status={status} query={query} />
    </ActionToolbar>,
  );
}

const click = () => fireEvent.click(screen.getByRole("button", { name: "Export customers to CSV" }));

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:csv");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("ExportCustomers", () => {
  it("starts an export of the list's query and downloads the file once it is ready", async () => {
    const start = vi.fn(async () => ({ ok: true, jobId: "j1" }) as const);
    setup(start, async () => finished);
    click();
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Your export was downloaded."));
    expect(start).toHaveBeenCalledWith("q=acme&sort=name&dir=asc");
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledOnce();
    const blob = (URL.createObjectURL as ReturnType<typeof vi.fn>).mock.calls[0][0] as Blob;
    expect(await blob.text()).toBe("Name\r\n");
    expect(blob.type).toBe("text/csv;charset=utf-8");
  });

  it("names the file by date", async () => {
    let name = "";
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      name = this.download;
    });
    setup(async () => ({ ok: true, jobId: "j1" }), async () => finished);
    click();
    await waitFor(() => expect(name).toMatch(/^customers-\d{4}-\d{2}-\d{2}\.csv$/));
  });

  it("shows progress while the worker writes the file and downloads nothing yet", async () => {
    setup(async () => ({ ok: true, jobId: "j1" }), async () => ({ id: "j1", kind: "export", status: "queued" }));
    click();
    expect((await screen.findByRole("status")).textContent).toBe("Preparing your export.");
    expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled();
  });

});

describe("ExportCustomers failures", () => {
  it("shows why an export could not be started", async () => {
    setup(async () => ({ ok: false, error: "There are too many customers to export at once." }), vi.fn());
    click();
    expect((await screen.findByRole("alert")).textContent).toBe("There are too many customers to export at once.");
  });

  it("shows a message when starting the export throws", async () => {
    setup(async () => {
      throw new Error("network");
    }, vi.fn());
    click();
    expect((await screen.findByRole("alert")).textContent).toBe("The export could not be started. Try again.");
  });

  it("shows the worker's failure and downloads nothing", async () => {
    setup(
      async () => ({ ok: true, jobId: "j1" }),
      async () => ({ id: "j1", kind: "export", status: "failed", failureMessage: "The customers could not be exported" }),
    );
    click();
    expect((await screen.findByRole("alert")).textContent).toBe("The customers could not be exported");
    expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled();
  });

  it("says so when the job cannot be found", async () => {
    setup(async () => ({ ok: true, jobId: "j1" }), async () => null);
    click();
    expect((await screen.findByRole("alert")).textContent).toContain("could not be found");
  });

  it("disables the button while starting and lets the user export again after", async () => {
    let release: (value: StartResult) => void = () => {};
    const start = vi.fn(() => new Promise<StartResult>((resolve) => (release = resolve)));
    setup(start, async () => finished);
    click();
    expect(screen.getByRole("button", { name: "Export customers to CSV" }).getAttribute("aria-disabled")).toBe("true");
    release({ ok: true, jobId: "j1" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Export customers to CSV" }).getAttribute("aria-disabled")).not.toBe("true"));
  });

  it("falls back to a generic failure message", async () => {
    setup(async () => ({ ok: true, jobId: "j1" }), async () => ({ id: "j1", kind: "export", status: "failed" }));
    click();
    expect((await screen.findByRole("alert")).textContent).toBe("The export failed. Try again.");
  });
});
