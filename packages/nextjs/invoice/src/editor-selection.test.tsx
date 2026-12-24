import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { chooseOption } from "@invoice-builder/nextjs-app-shell/vitest-select";
import { InvoiceEditor } from "./editor";
import type { RecordSelectionProps } from "./record-selection-card";
import { EMPTY_VALUES, valuesForCustomer, type CustomerOption, type InvoiceFormState } from "./validation";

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

const selection: RecordSelectionProps = {
  title: "Approved work",
  noCustomerText: "Choose a customer first",
  emptyText: "Nothing approved",
  staleText: "Some are gone",
  invalidText: "Not saved",
  unavailableText: "Unavailable",
  options: {
    c1: [
      { id: "a", label: "Week 1", detail: "37.50 hours" },
      { id: "b", label: "Week 2", detail: "40 hours" },
    ],
  },
  initial: ["a"],
};

function renderEditor(state: InvoiceFormState = undefined, props: Partial<RecordSelectionProps> = {}, from = acme) {
  const action = vi.fn<(previous: InvoiceFormState, data: FormData) => Promise<InvoiceFormState>>(async () => state);
  const added: { current: (next: CustomerOption) => void } = { current: () => undefined };
  render(
    <InvoiceEditor
      action={action}
      initial={from.id ? valuesForCustomer(from) : EMPTY_VALUES}
      customers={[acme, beta]}
      selection={{ ...selection, ...props }}
      submitLabel="Save"
      renderAddCustomer={(onAdded) => {
        added.current = onAdded;
        return null;
      }}
    />,
  );
  return { action, added };
}

const box = (name: RegExp) => screen.getByRole("checkbox", { name });
const checked = (name: RegExp) => box(name).getAttribute("aria-checked");
const sent = () => (document.querySelector('input[name="selectedRecordIds"]') as HTMLInputElement).value;
const save = () => act(async () => void fireEvent.click(screen.getByRole("button", { name: "Save" })));

describe("InvoiceEditor record selection", () => {
  it("lists the customer's records in a labelled group and submits the chosen ids", async () => {
    const { action } = renderEditor();
    expect(screen.getByRole("group", { name: "Approved work" })).toBeTruthy();
    expect([checked(/Week 1 *37.50 hours/), checked(/Week 2/)]).toEqual(["true", "false"]);
    fireEvent.click(box(/Week 2/));
    expect(sent()).toBe('["a","b"]');
    fireEvent.click(box(/Week 1/));
    await save();
    await waitFor(() => expect(action).toHaveBeenCalled());
    expect(action.mock.calls[0][1].get("selectedRecordIds")).toBe('["b"]');
    expect(checked(/Week 2/)).toBe("true");
  });

  it("clears the selection when the customer changes, even back again", async () => {
    renderEditor();
    await chooseOption("Customer", "Beta");
    expect(screen.getByText("Nothing approved")).toBeTruthy();
    expect(sent()).toBe("[]");
    await chooseOption("Customer", "Acme");
    expect([checked(/Week 1/), sent()]).toEqual(["false", "[]"]);
    await chooseOption("Customer", "Select a customer");
    expect(screen.getByText("Choose a customer first")).toBeTruthy();
  });

  it("shows the empty state for a customer added from the drawer", () => {
    const { added } = renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Add new customer" }));
    act(() => added.current(customer("c3", "Gamma")));
    expect(screen.getByText("Nothing approved")).toBeTruthy();
    expect(sent()).toBe("[]");
  });

  it("asks for a customer first", () => {
    renderEditor(undefined, { initial: [] }, customer("", ""));
    expect(screen.getByText("Choose a customer first")).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("drops stored ids that are no longer offered, with a notice until saved", async () => {
    renderEditor({ values: valuesForCustomer(acme), saved: true }, { initial: ["a", "gone"] });
    expect(screen.getByText("Some are gone")).toBeTruthy();
    expect(sent()).toBe('["a"]');
    await save();
    await waitFor(() => expect(screen.queryByText("Some are gone")).toBeNull());
  });

  it("announces a refused selection, marks the record and lets the user clear it", async () => {
    renderEditor({ values: valuesForCustomer(acme), errors: { sellerName: "Too long" }, invalidRecordIds: ["a"] });
    await save();
    await waitFor(() => expect(screen.getByText("Not saved").getAttribute("role")).toBe("alert"));
    expect(screen.getByText("Too long")).toBeTruthy();
    expect(box(/Week 1.*Unavailable/).getAttribute("aria-invalid")).toBe("true");
    expect(box(/Week 2/).getAttribute("aria-invalid")).toBeNull();
    expect(sent()).toBe('["a"]');
    fireEvent.click(box(/Week 1/));
    expect(sent()).toBe("[]");
  });
});
