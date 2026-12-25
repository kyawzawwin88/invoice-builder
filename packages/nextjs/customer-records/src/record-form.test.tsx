import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { optionTexts, selectInput } from "@invoice-builder/nextjs-app-shell/vitest-select";
import type { RecordFormState } from "./actions";
import { CONTRACT, PROJECT, type RecordKind } from "./definition";
import { RecordForm } from "./record-form";

const blank = { title: "", reference: "", startDate: "", endDate: "", value: "" };
const refs = { contract: [{ id: "c1", label: "MSA" }] };

describe("RecordForm", () => {
  it("renders every field with its label and the submit label", () => {
    render(<RecordForm kind={CONTRACT} action={async () => ({})} initial={blank} idPrefix="t" submitLabel="Add contract" references={refs} />);
    for (const label of ["Title", "Reference", "Start date", "End date", "Value"]) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }
    expect((screen.getByLabelText("Start date") as HTMLInputElement).type).toBe("date");
    expect(screen.getByLabelText("Value").getAttribute("inputmode")).toBe("decimal");
    expect(screen.getByLabelText("Title").getAttribute("inputmode")).toBeNull();
    expect(screen.getByRole("button", { name: "Add contract" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.querySelector("input[name=recordId]")).toBeNull();
  });

  it("asks for a percentage with a decimal keyboard", () => {
    const kind: RecordKind = { kind: "task", title: "Tasks", noun: "task", fields: [{ name: "done", label: "Done (%)", type: "percent", required: true }] };
    render(<RecordForm kind={kind} action={async () => ({})} initial={{ done: "33.33" }} idPrefix="t" submitLabel="Add task" references={{}} />);
    const input = screen.getByLabelText("Done (%)") as HTMLInputElement;
    expect([input.type, input.getAttribute("inputmode"), input.value]).toEqual(["text", "decimal", "33.33"]);
  });

  it("offers the statuses, and the customer's contracts or None for the optional link", async () => {
    render(<RecordForm kind={PROJECT} action={async () => ({})} initial={{ name: "", contract: "c1", status: "Active" }} recordId="r1" idPrefix="p" submitLabel="Save" references={refs} />);
    expect(await optionTexts("Contract")).toEqual(["None", "MSA"]);
    expect(await optionTexts("Status")).toEqual(["Planned", "Active", "On hold", "Completed"]);
    expect(selectInput("Contract").value).toBe("c1");
    expect(selectInput("Status").value).toBe("Active");
    expect((document.querySelector("input[name=recordId]") as HTMLInputElement).value).toBe("r1");
  });

  it("offers no choices when the customer has no contracts", async () => {
    render(<RecordForm kind={PROJECT} action={async () => ({})} initial={{ name: "", contract: "", status: "Planned" }} idPrefix="p" submitLabel="Save" references={{}} />);
    expect(await optionTexts("Contract")).toEqual(["None"]);
  });

  it("shows the server's error and keeps the typed values", async () => {
    const action = vi.fn(async (_s: RecordFormState, data: FormData): Promise<RecordFormState> => ({ error: "Value must be an amount such as 42.00", values: { ...blank, value: String(data.get("value")) } }));
    render(<RecordForm kind={CONTRACT} action={action} initial={blank} idPrefix="t" submitLabel="Add" references={refs} />);
    fireEvent.change(screen.getByLabelText("Value"), { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Value must be an amount such as 42.00"));
    expect((screen.getByLabelText("Value") as HTMLInputElement).value).toBe("abc");
  });

  it("confirms a save", async () => {
    render(<RecordForm kind={CONTRACT} action={async () => ({ saved: true })} initial={blank} idPrefix="t" submitLabel="Add" references={refs} />);
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(screen.getByText("Saved")).toBeTruthy());
  });
});
