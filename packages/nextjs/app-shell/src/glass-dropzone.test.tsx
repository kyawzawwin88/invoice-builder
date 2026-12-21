import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { GlassDropzone } from "./glass-dropzone";

const messages = {
  "file-invalid-type": "Wrong type.",
  "file-too-large": "Too big.",
  "too-many-files": "One file only.",
};

class FakeTransfer {
  private list: File[] = [];
  items = { add: (file: File) => this.list.push(file) };
  get files() {
    return this.list as unknown as FileList;
  }
}

const csv = (name = "a.csv", size = 10) => new File(["x".repeat(size)], name, { type: "text/csv" });

function setup(onRejectionChange?: (rejected: boolean) => void) {
  const { container } = render(
    <>
      <p id="help">Help</p>
      <GlassDropzone
        name="file"
        label="CSV file"
        accept={{ "text/csv": [".csv"] }}
        maxSize={100}
        messages={messages}
        describedBy="help"
        onRejectionChange={onRejectionChange}
      />
    </>,
  );
  const input = container.querySelector("input[type=file]") as HTMLInputElement;
  // jsdom only accepts a real FileList; a plain property lets the component assign the fake one.
  Object.defineProperty(input, "files", { configurable: true, writable: true, value: [] });
  const zone = screen.getByRole("button", { name: "CSV file" });
  return { input, zone };
}

const transferOf = (files: File[]) => ({
  files,
  types: ["Files"],
  items: files.map((file) => ({ kind: "file", type: file.type, getAsFile: () => file })),
});
const drop = (zone: HTMLElement, files: File[]) => fireEvent.drop(zone, { dataTransfer: transferOf(files) });

describe("GlassDropzone", () => {
  beforeEach(() => vi.stubGlobal("DataTransfer", FakeTransfer));
  afterEach(() => vi.unstubAllGlobals());

  it("is a labelled, described, keyboard focusable drop zone over a named file input", () => {
    const { input, zone } = setup();
    expect(zone.getAttribute("aria-describedby")).toBe("help");
    expect(zone.getAttribute("tabindex")).toBe("0");
    expect(zone.className).toContain("ib-glass-dropzone");
    expect(input.name).toBe("file");
    expect(input.accept).toContain(".csv");
    expect(screen.getByText("No file chosen")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("puts a dropped file in the form input and shows its name", async () => {
    const onChange = vi.fn();
    const { input, zone } = setup(onChange);
    const file = csv();
    drop(zone, [file]);
    expect(await screen.findByText("a.csv")).toBeTruthy();
    expect(Array.from(input.files ?? [])).toEqual([file]);
    expect(onChange).toHaveBeenLastCalledWith(false);
  });

  it("puts a picked file in the form input", async () => {
    const { input } = setup();
    fireEvent.change(input, { target: { files: [csv("picked.csv")] } });
    expect(await screen.findByText("picked.csv")).toBeTruthy();
    expect(Array.from(input.files ?? []).map((f) => f.name)).toEqual(["picked.csv"]);
  });

  it.each([
    ["wrong type", [new File(["x"], "a.txt", { type: "text/plain" })], "Wrong type."],
    ["too large", [csv("big.csv", 500)], "Too big."],
    ["many files", [csv("a.csv"), csv("b.csv")], "One file only."],
  ])("rejects %s with an alert and an empty form input", async (_, files, message) => {
    const onChange = vi.fn();
    const { input, zone } = setup(onChange);
    drop(zone, files);
    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(input.files?.length ?? 0).toBe(0);
    expect(zone.getAttribute("aria-invalid")).toBe("true");
    expect(onChange).toHaveBeenLastCalledWith(true);
  });

  it("clears the alert when a valid file follows a rejected one", async () => {
    const { zone } = setup();
    drop(zone, [new File(["x"], "a.txt", { type: "text/plain" })]);
    await screen.findByRole("alert");
    drop(zone, [csv()]);
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("marks the zone while a file is dragged over it", async () => {
    const { zone } = setup();
    fireEvent.dragEnter(zone, { dataTransfer: transferOf([csv()]) });
    await waitFor(() => expect(zone.getAttribute("data-drag-active")).toBe("true"));
  });
});
