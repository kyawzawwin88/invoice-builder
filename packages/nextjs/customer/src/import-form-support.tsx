import { fireEvent, render, screen } from "@testing-library/react";
import type { ImportState } from "./actions";
import { ImportForm } from "./import-form";
import type { CsvJobView } from "./csv-job-service";
import type { ImportRow } from "./import";

export const row = (n: number, status: ImportRow["status"], reasons: string[] = [], name = `C${n}`): ImportRow => ({
  row: n,
  name,
  billingEmail: "",
  status,
  reasons,
});

export const map: ImportState = {
  step: "map",
  csv: "Name,Other\nAcme,x\n",
  headers: ["Name", ""],
  mapping: ["name", ""],
};

export function setup(
  action: (state: ImportState, data: FormData) => Promise<ImportState>,
  status: (jobId: string) => Promise<CsvJobView | null> = vi.fn(async () => null),
) {
  render(<ImportForm action={action} status={status} />);
  // jsdom only accepts a real FileList; a plain property lets the drop zone assign the fake one.
  const input = document.querySelector("input[type=file]");
  if (input) Object.defineProperty(input, "files", { configurable: true, writable: true, value: [] });
}

export const job: ImportState = { step: "job", jobId: "j1" };
export const view = (overrides: Partial<CsvJobView>): CsvJobView => ({ id: "j1", kind: "import", status: "queued", ...overrides });

export class FakeTransfer {
  private list: File[] = [];
  items = { add: (file: File) => this.list.push(file) };
  get files() {
    return this.list as unknown as FileList;
  }
}

export const dropOn = (files: File[]) =>
  fireEvent.drop(screen.getByRole("button", { name: "CSV file" }), {
    dataTransfer: {
      files,
      types: ["Files"],
      items: files.map((file) => ({ kind: "file", type: file.type, getAsFile: () => file })),
    },
  });
