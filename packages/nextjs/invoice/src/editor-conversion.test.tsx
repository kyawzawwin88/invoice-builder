import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { chooseOption } from "@invoice-builder/nextjs-app-shell/vitest-select";
import { InvoiceEditor } from "./editor";
import type { LineItem } from "./line-items";
import type { RecordSelectionProps } from "./record-selection-card";
import { valuesForCustomer, type CustomerOption, type InvoiceFormState } from "./validation";

const customer = (id: string, name: string): CustomerOption => ({
  id,
  name,
  currency: "EUR",
  paymentTerms: "14",
  billingAddress: "1 Main St",
  taxRate: "",
  language: "",
  reminderSchedule: "",
});
const [acme, beta] = [customer("c1", "Acme"), customer("c2", "Beta")];

const line = (description: string): LineItem => ({ description, quantity: "2", unitPrice: "10" });
const selection: RecordSelectionProps = {
  title: "Work",
  noCustomerText: "Choose a customer first",
  emptyText: "Nothing",
  staleText: "Gone",
  invalidText: "Not saved",
  unavailableText: "Unavailable",
  convert: {
    buttonLabel: "Add lines",
    nothingSelectedText: "Select one first",
    addedText: "Added",
    presentText: "Present",
    failedText: "Failed",
    removedText: "Removed",
  },
  options: {
    c1: [
      { id: "a", label: "Week 1", detail: "d", line: line("First") },
      { id: "b", label: "Week 2", detail: "d", problem: "no rate" },
    ],
  },
  initial: [],
};

interface Setup {
  rows?: LineItem[];
  props?: RecordSelectionProps;
  state?: InvoiceFormState;
}

function renderEditor({ rows, props = selection, state }: Setup = {}) {
  render(
    <InvoiceEditor
      action={async () => state}
      initial={valuesForCustomer(acme)}
      initialLineItems={rows}
      customers={[acme, beta]}
      selection={props}
      submitLabel="Save"
      renderAddCustomer={() => null}
    />,
  );
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const tick = (name: RegExp) => fireEvent.click(screen.getByRole("checkbox", { name }));
const sent = () => JSON.parse((document.querySelector('input[name="lineItems"]') as HTMLInputElement).value) as LineItem[];
const status = () => screen.getByRole("status").textContent;
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("InvoiceEditor line conversion", () => {
  it("adds nothing on ticking, then one line per selected record in place of the blank row", () => {
    renderEditor();
    expect(status()).toBe("");
    tick(/Week 1/);
    tick(/Week 2/);
    expect(sent()).toEqual([{ description: "", quantity: "", unitPrice: "" }]);
    click("Add lines");
    expect(sent()).toEqual([{ ...line("First"), sourceId: "a" }]);
    expect(status()).toBe("Added: 1. Failed: Week 2 (no rate).");
    expect(screen.getAllByText("€20.00").length).toBeGreaterThan(0);
  });

  it("asks for a selection and adds nothing", () => {
    renderEditor();
    click("Add lines");
    expect(status()).toBe("Select one first");
    expect(sent()).toHaveLength(1);
  });

  it("keeps typed lines, does not repeat an edited line and announces the repeat again", () => {
    renderEditor();
    type("Description 1", "Typed");
    tick(/Week 1/);
    click("Add lines");
    type("Quantity 2", "5");
    click("Add lines");
    const first = screen.getByRole("status").firstChild;
    click("Add lines");
    expect(screen.getByRole("status").firstChild).not.toBe(first);
    expect(status()).toBe("Added: 0. Present: 1.");
    expect(sent().map(({ description, quantity }) => [description, quantity])).toEqual([["Typed", ""], ["First", "5"]]);
  });

  it("does not repeat a line of a reopened draft", () => {
    renderEditor({ rows: [{ ...line("Stored"), sourceId: "a" }] });
    tick(/Week 1/);
    click("Add lines");
    expect(sent()).toHaveLength(1);
    expect(status()).toBe("Added: 0. Present: 1.");
  });

});

describe("InvoiceEditor converted lines", () => {
  it("removes converted lines, not typed ones, when the customer changes", async () => {
    renderEditor({ rows: [line("Typed"), { ...line("Stored"), sourceId: "a" }] });
    await chooseOption("Customer", "Beta");
    expect(sent()).toEqual([line("Typed")]);
    expect(status()).toBe("Removed: 1.");
    await chooseOption("Customer", "Acme");
    expect(status()).toBe("");
  });

  it("leaves one blank row when every line was converted", async () => {
    renderEditor({ rows: [{ ...line("Stored"), sourceId: "a" }] });
    await chooseOption("Customer", "Select a customer");
    expect(sent()).toEqual([{ description: "", quantity: "", unitPrice: "" }]);
  });

  it("keeps a save's row error on its row when conversion moves it", async () => {
    const state = { values: valuesForCustomer(acme), lineItemErrors: { 1: { quantity: "Bad quantity" } } };
    renderEditor({ state });
    click("Add line item");
    type("Description 2", "Typed");
    await act(async () => click("Save"));
    await waitFor(() => expect(screen.getByLabelText("Quantity 2").getAttribute("aria-invalid")).toBe("true"));
    tick(/Week 1/);
    click("Add lines");
    expect(sent().map(({ description }) => description)).toEqual(["Typed", "First"]);
    expect(screen.getByLabelText("Quantity 1").getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByLabelText("Quantity 2").getAttribute("aria-invalid")).toBeNull();
  });

  it("keeps a stored row's issue on its row when the blank rows before it go", () => {
    render(
      <InvoiceEditor
        action={async () => undefined}
        initial={valuesForCustomer(acme)}
        initialLineItems={[{ description: "", quantity: "", unitPrice: "" }, line("Stored")]}
        initialIssues={{ errors: {}, lineItemErrors: { 1: { unitPrice: "Bad price" } } }}
        customers={[acme]}
        selection={selection}
        submitLabel="Save"
        renderAddCustomer={() => null}
      />,
    );
    tick(/Week 1/);
    click("Add lines");
    expect(screen.getByLabelText("Unit price 1").getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByLabelText("Unit price 2").getAttribute("aria-invalid")).toBeNull();
  });

  it("offers no button and keeps marked lines on a customer change without a conversion", async () => {
    renderEditor({ rows: [{ ...line("Stored"), sourceId: "a" }], props: { ...selection, convert: undefined } });
    expect(screen.queryByRole("button", { name: "Add lines" })).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    await chooseOption("Customer", "Beta");
    expect(sent()).toHaveLength(1);
  });
});
