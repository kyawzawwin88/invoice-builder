import { act, fireEvent, render, screen } from "@testing-library/react";
import { customer } from "./detail-view-test-support";
import { EditCustomer } from "./edit-customer";
import { CustomerForm } from "./form";
import { MY, renderIn } from "./locale-test-support";
import { EMPTY_VALUES, readFields, REQUIRED_FIELDS, validateCustomer } from "./validation";

vi.mock("next/navigation", () => import("@invoice-builder/nextjs-app-shell/vitest-navigation"));

const noop = async () => undefined;
const ENGLISH = ["Name", "Billing email", "Address line 1", "Country"].map((label) => `${label} (required)`);
const BURMESE = ["အမည်", "ငွေတောင်းခံရန် အီးမေးလ်", "လိပ်စာ စာကြောင်း ၁", "နိုင်ငံ"].map(
  (label) => `${label} (လိုအပ်သည်)`,
);

/** The label texts of every control marked as required for assistive technology. */
const marked = () =>
  [...document.querySelectorAll('[aria-required="true"]')].map(
    (control) => document.querySelector(`label[for="${control.id}"]`)?.textContent,
  );

function expectMarks(labels: string[], mark: string) {
  expect(marked()).toEqual(labels);
  expect(screen.getAllByText(mark)).toHaveLength(labels.length);
}

describe("required customer fields", () => {
  it("marks only the required fields before any submit, when creating", () => {
    render(<CustomerForm action={noop} initial={EMPTY_VALUES} submitLabel="Save" />);
    expectMarks(ENGLISH, "(required)");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.querySelector("[required]:not([aria-hidden])")).toBeNull();
  });

  it("marks them in the reader's language", () => {
    renderIn(<CustomerForm action={noop} initial={EMPTY_VALUES} submitLabel="Go" />, MY.language);
    expectMarks(BURMESE, "(လိုအပ်သည်)");
  });

  it("marks them in the inline add form", () => {
    render(<CustomerForm action={noop} initial={EMPTY_VALUES} submitLabel="Add customer" onCreated={vi.fn()} />);
    expectMarks(ENGLISH, "(required)");
  });

  it("marks them in the edit drawer", async () => {
    render(<EditCustomer action={noop} customer={customer} taxIdCheck={{ status: "not_checked", checkedAt: null }} />);
    await act(async () => fireEvent.click(document.getElementById("edit-customer") as HTMLElement));
    expectMarks(ENGLISH, "(required)");
  });

  it("keeps the marks, the values and the server's errors after a rejected save", async () => {
    const action = async (_state: unknown, data: FormData) => ({
      values: readFields(data),
      errors: { line1: "Address line 1 is required", country: "Country is required" },
    });
    render(<CustomerForm action={action} initial={EMPTY_VALUES} submitLabel="Save" />);
    fireEvent.change(screen.getByLabelText("Name (required)"), { target: { value: "Acme" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findAllByRole("alert")).toHaveLength(2);
    expectMarks(ENGLISH, "(required)");
    expect((screen.getByLabelText("Name (required)") as HTMLInputElement).value).toBe("Acme");
    expect(screen.getByLabelText("Country (required)").getAttribute("aria-describedby")).toBe("country-error");
  });

  it("marks exactly the fields that server validation requires", () => {
    const result = validateCustomer(EMPTY_VALUES);
    expect(REQUIRED_FIELDS).toEqual(["name", "billingEmail", "line1", "country"]);
    expect(result.ok ? [] : Object.keys(result.errors)).toEqual(REQUIRED_FIELDS);
  });
});
