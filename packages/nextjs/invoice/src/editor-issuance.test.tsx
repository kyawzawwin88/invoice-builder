import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { chooseOption } from "@invoice-builder/nextjs-app-shell/vitest-select";
import { InvoiceEditor } from "./editor";
import { EMPTY_VALUES, type CustomerOption, type InvoiceFormState, type IssuanceIssues, type ShownIssues } from "./validation";

const acme: CustomerOption = {
  id: "c1",
  name: "Acme",
  currency: "EUR",
  paymentTerms: "14",
  billingAddress: "1 Main St",
  taxRate: "",
  language: "",
  reminderSchedule: "",
};

const issues: IssuanceIssues = {
  errors: { sellerName: "sellerNameRequired", sellerBillingAddress: "sellerAddressRequired" },
  lineItemErrors: {},
};
/** The same issues as a save action answers them. */
const worded = {
  errors: { sellerName: "Seller name is required", sellerBillingAddress: "Seller billing address is required" },
  lineItemErrors: {},
} satisfies ShownIssues;

function renderEditor(props: Partial<Parameters<typeof InvoiceEditor>[0]> = {}) {
  return render(
    <InvoiceEditor
      action={async () => undefined}
      initial={EMPTY_VALUES}
      customers={[acme]}
      submitLabel="Save"
      renderAddCustomer={() => null}
      {...props}
    />,
  );
}

const input = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const save = () => fireEvent.click(screen.getByRole("button", { name: "Save" }));

function described(label: string) {
  const element = input(label);
  const id = element.getAttribute("aria-describedby");
  return element.getAttribute("aria-invalid") === "true" && id ? document.getElementById(id)?.textContent : null;
}

describe("InvoiceEditor issuance notices", () => {
  it("shows none on a new invoice", () => {
    renderEditor();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("ties each stored error to its input", () => {
    renderEditor({ initialIssues: issues });
    expect(described("Seller name")).toBe("Seller name is required");
    expect(described("Seller billing address")).toBe("Seller billing address is required");
  });

  it("keeps only what is still outstanding after a successful save", async () => {
    const left = { errors: { sellerBillingAddress: worded.errors.sellerBillingAddress }, lineItemErrors: {} };
    const action = vi.fn(async (): Promise<InvoiceFormState> => ({ values: EMPTY_VALUES, saved: true, issues: left }));
    renderEditor({ initialIssues: issues, action });
    fireEvent.change(input("Seller name"), { target: { value: "Ada" } });
    save();
    await waitFor(() => expect(screen.queryByText("Seller name is required")).toBeNull());
    expect(described("Seller billing address")).toBe("Seller billing address is required");
  });

  it("clears every notice once the saved draft is ready", async () => {
    renderEditor({ initialIssues: issues, action: async () => ({ values: EMPTY_VALUES, saved: true }) });
    save();
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("puts a failed save's error over the notice on the same field", async () => {
    const tooLong = "Seller name must be at most 200 characters";
    const action = async () => ({ values: EMPTY_VALUES, errors: { sellerName: tooLong }, issues: worded });
    renderEditor({ initialIssues: issues, action });
    save();
    await waitFor(() => expect(described("Seller name")).toBe(tooLong));
    expect(screen.queryByText("Seller name is required")).toBeNull();
    expect(described("Seller billing address")).toBe("Seller billing address is required");
  });

  it("keeps the seller when a customer is picked", async () => {
    renderEditor();
    fireEvent.change(input("Seller name"), { target: { value: "Ada" } });
    fireEvent.change(input("Seller billing address"), { target: { value: "9 Quay" } });
    await chooseOption("Customer", "Acme");
    expect(input("Seller name").value).toBe("Ada");
    expect(input("Seller billing address").value).toBe("9 Quay");
    expect(input("Billing address").value).toBe("1 Main St");
  });
});

describe("InvoiceEditor line-item notices", () => {
  const missing: IssuanceIssues = { errors: { lineItems: "noLines" }, lineItemErrors: {} };
  const wordedMissing: ShownIssues = { errors: { lineItems: "Add at least one line item" }, lineItemErrors: {} };

  it("announces that there are no line items and ties it to the first row", () => {
    renderEditor({ initialIssues: missing });
    expect(screen.getByRole("alert").textContent).toBe("Add at least one line item");
    expect(described("Description 1")).toBe("Add at least one line item");
  });

  it("yields to the row errors of a failed save", async () => {
    const action = async () => ({
      values: EMPTY_VALUES,
      lineItemErrors: { 0: { description: "Description is required" } },
      issues: wordedMissing,
    });
    renderEditor({ initialIssues: missing, action });
    save();
    await waitFor(() => expect(described("Description 1")).toBe("Description is required"));
    expect(screen.queryByText("Add at least one line item")).toBeNull();
  });

  it("keeps a stored row's error on its row when an earlier row is removed", async () => {
    const rows = ["First", "Second"].map((description) => ({ description, quantity: "1", unitPrice: "1" }));
    const bad: IssuanceIssues = { errors: {}, lineItemErrors: { 1: { quantity: "quantity" } } };
    renderEditor({ initialIssues: bad, initialLineItems: rows });
    expect(described("Quantity 2")).toBe("Enter a quantity greater than 0 with at most 2 decimals");
    fireEvent.click(screen.getByRole("button", { name: "Remove line item 1" }));
    fireEvent.click(await screen.findByRole("button", { name: "Remove" }));
    await waitFor(() => expect(input("Description 1").value).toBe("Second"));
    expect(described("Quantity 1")).toBe("Enter a quantity greater than 0 with at most 2 decimals");
    fireEvent.click(screen.getByRole("button", { name: "Add line item" }));
    expect(described("Quantity 2")).toBeNull();
  });
});
