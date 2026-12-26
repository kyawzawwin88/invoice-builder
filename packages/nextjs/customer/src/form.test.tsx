import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { chooseOption, optionTexts, selectInput } from "@invoice-builder/nextjs-app-shell/vitest-select";
import { CustomerForm } from "./form";
import { EMPTY_VALUES, readFields, type FieldValues } from "./validation";

const initial: FieldValues = { ...EMPTY_VALUES, name: "Acme", defaultCurrency: "EUR" };

describe("CustomerForm", () => {
  it("renders every field with its initial value and a submit button", () => {
    render(<CustomerForm action={async () => undefined} initial={initial} submitLabel="Save" />);
    expect((screen.getByLabelText("Name (required)") as HTMLInputElement).value).toBe("Acme");
    expect(selectInput("Default currency").value).toBe("EUR");
    expect(
      (screen.getByLabelText("Default payment terms (days net)") as HTMLInputElement).value,
    ).toBe("30");
    expect(screen.getByLabelText("Billing email (required)").getAttribute("type")).toBe("email");
    expect(screen.getByLabelText("Tax ID")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("shows the saved tax ID check beside the tax ID only when one is given", () => {
    const { rerender } = render(
      <CustomerForm action={async () => undefined} initial={initial} submitLabel="Save" />,
    );
    expect(screen.queryByText(/last checked/)).toBeNull();
    rerender(
      <CustomerForm
        action={async () => undefined}
        initial={initial}
        taxIdCheck={{ status: "unverified", checkedAt: new Date("2026-02-03T04:05:06Z") }}
        submitLabel="Save"
      />,
    );
    expect(screen.getByText(/Unverified .*last checked 2026-02-03 04:05 UTC/)).toBeTruthy();
  });

  it("offers the tax rate, language and reminder schedule defaults, unset by default", async () => {
    const { rerender } = render(
      <CustomerForm action={async () => undefined} initial={initial} submitLabel="Save" />,
    );
    expect((screen.getByLabelText("Default tax rate (%)") as HTMLInputElement).value).toBe("");
    expect(selectInput("Default language").value).toBe("");
    expect(selectInput("Default reminder schedule").value).toBe("");
    expect(await optionTexts("Default language")).toContain("English");
    expect(await optionTexts("Default reminder schedule")).toContain("3 days after due");
    rerender(
      <CustomerForm
        action={async () => undefined}
        initial={{ ...initial, defaultTaxRate: "5", defaultLanguage: "en", defaultReminderSchedule: "on-due" }}
        submitLabel="Save"
      />,
    );
    expect((screen.getByLabelText("Default tax rate (%)") as HTMLInputElement).value).toBe("5");
    expect(selectInput("Default language").value).toBe("en");
    expect(selectInput("Default reminder schedule").value).toBe("on-due");
  });

  it("shows errors beside fields and keeps the entered values", async () => {
    const action = vi.fn(async (_state: unknown, data: FormData) => ({
      values: { ...EMPTY_VALUES, name: String(data.get("name")) },
      errors: { billingEmail: "Billing email is required", defaultCurrency: "Choose a currency" },
    }));
    render(<CustomerForm action={action} initial={initial} submitLabel="Save" />);
    fireEvent.change(screen.getByLabelText("Name (required)"), { target: { value: "Typed" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(2));
    const email = screen.getByLabelText("Billing email (required)");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(email.getAttribute("aria-describedby")).toBe("billingEmail-error");
    expect(screen.getByText("Billing email is required").id).toBe("billingEmail-error");
    expect((screen.getByLabelText("Name (required)") as HTMLInputElement).value).toBe("Typed");
  });

  it("shows an accessible upgrade prompt and keeps the values when the plan limit is reached", async () => {
    const action = vi.fn(async (_state: unknown, data: FormData) => ({
      values: { ...EMPTY_VALUES, name: String(data.get("name")) },
      limitReached: { plan: "free", planLabel: "Free", limit: 25 },
    }));
    render(<CustomerForm action={action} initial={initial} submitLabel="Save" />);
    fireEvent.change(screen.getByLabelText("Name (required)"), { target: { value: "Typed" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(
      "You have reached the active customer limit for the Free plan (25). Upgrade your plan to raise the limit.",
    );
    expect((screen.getByLabelText("Name (required)") as HTMLInputElement).value).toBe("Typed");
    expect(screen.queryByText("Customer added")).toBeNull();
  });

  it("announces a saved edit", async () => {
    render(
      <CustomerForm
        action={async () => ({ values: initial, saved: true })}
        initial={initial}
        submitLabel="Save"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect((await screen.findByRole("status")).textContent).toBe("Customer saved");
  });

  it("keeps every saved value after the post-action form reset, and resubmits them", async () => {
    const submitted: FormData[] = [];
    const action = vi.fn(async (_state: unknown, data: FormData) => {
      submitted.push(data);
      return { values: readFields(data), saved: true };
    });
    render(<CustomerForm action={action} initial={initial} submitLabel="Save" />);

    fireEvent.change(screen.getByLabelText("Name (required)"), { target: { value: "Renamed" } });
    fireEvent.change(screen.getByLabelText("Tax ID"), { target: { value: "TX-9" } });
    await chooseOption("Default currency", "JPY");
    fireEvent.change(screen.getByLabelText("Default payment terms (days net)"), {
      target: { value: "45" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("status");

    await waitFor(() => {
      expect(selectInput("Default currency").value).toBe("JPY");
    });
    expect((screen.getByLabelText("Name (required)") as HTMLInputElement).value).toBe("Renamed");
    expect((screen.getByLabelText("Tax ID") as HTMLInputElement).value).toBe("TX-9");
    expect(
      (screen.getByLabelText("Default payment terms (days net)") as HTMLInputElement).value,
    ).toBe("45");

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
    expect(submitted[1]?.get("defaultCurrency")).toBe("JPY");
    expect(submitted[1]?.get("name")).toBe("Renamed");
    expect(submitted[1]?.get("defaultPaymentTerms")).toBe("45");
    await waitFor(() => {
      expect(selectInput("Default currency").value).toBe("JPY");
    });
  });

  it("reports each customer the action created, once, and announces it", async () => {
    const onCreated = vi.fn();
    const customer = {
      id: "c1",
      name: "Acme",
      currency: "EUR",
      paymentTerms: "30",
      billingAddress: "1 Main St",
      taxRate: "",
      language: "",
      reminderSchedule: "",
    };
    render(
      <CustomerForm
        action={async () => ({ values: EMPTY_VALUES, created: customer })}
        initial={EMPTY_VALUES}
        submitLabel="Add"
        onCreated={onCreated}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect((await screen.findByRole("status")).textContent).toBe("Customer added");
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    expect(onCreated).toHaveBeenCalledWith(customer);
  });

  it("accepts a created customer without a listener", async () => {
    render(
      <CustomerForm
        action={async () => ({
          values: EMPTY_VALUES,
          created: { id: "c1", name: "A", currency: "USD", paymentTerms: "30", billingAddress: "x", taxRate: "", language: "", reminderSchedule: "" },
        })}
        initial={EMPTY_VALUES}
        submitLabel="Add"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect((await screen.findByRole("status")).textContent).toBe("Customer added");
  });

  it("links each field's error to the field", async () => {
    const action = async () => ({
      values: EMPTY_VALUES,
      errors: { name: "Name is required" },
    });
    render(<CustomerForm action={action} initial={EMPTY_VALUES} submitLabel="Save" />);
    expect(screen.getByLabelText("Name (required)").getAttribute("aria-describedby")).toBeNull();
    expect(screen.getByLabelText("Name (required)").getAttribute("aria-invalid")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("alert");
    const name = screen.getByLabelText("Name (required)");
    expect(name.getAttribute("aria-invalid")).toBe("true");
    expect(name.getAttribute("aria-describedby")).toBe("name-error");
  });

  it("shows duplicate warnings beside the fields and resubmits with Save anyway", async () => {
    const submitted: FormData[] = [];
    const action = vi.fn(async (_state: unknown, data: FormData) => {
      submitted.push(data);
      return data.get("confirmDuplicate")
        ? { values: readFields(data), saved: true }
        : {
            values: readFields(data),
            warnings: {
              name: 'A customer named "Acme" already exists',
              billingEmail: "A customer with billing email a@b.co already exists (archived)",
            },
          };
    });
    render(<CustomerForm action={action} initial={initial} submitLabel="Save" />);
    expect(screen.queryByRole("button", { name: "Save anyway" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    const warning = await screen.findByText('A customer named "Acme" already exists');
    expect(warning.id).toBe("name-warning");
    const name = screen.getByLabelText("Name (required)");
    expect(name.getAttribute("aria-describedby")).toBe("name-warning");
    expect(name.getAttribute("aria-invalid")).toBeNull();
    expect(screen.getByLabelText("Billing email (required)").getAttribute("aria-describedby")).toBe(
      "billingEmail-warning",
    );
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Save anyway" }));
    expect((await screen.findByText("Customer saved")).tagName).toBe("OUTPUT");
    expect(submitted[1]?.get("confirmDuplicate")).toBe("1");
    expect(submitted[1]?.get("name")).toBe("Acme");
    expect(screen.queryByRole("button", { name: "Save anyway" })).toBeNull();
  });

  it("describes a field with both an error and a warning by both", async () => {
    const action = async () => ({
      values: EMPTY_VALUES,
      errors: { name: "Name is required" },
      warnings: { name: "dup" },
    });
    render(<CustomerForm action={action} initial={EMPTY_VALUES} submitLabel="Save" />);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("alert");
    expect(screen.getByLabelText("Name (required)").getAttribute("aria-describedby")).toBe(
      "name-error name-warning",
    );
  });

  it("renders every control on the default glass and the submit button in the neutral grey", () => {
    render(<CustomerForm action={async () => undefined} initial={initial} submitLabel="Save" />);
    const controls = [...screen.getAllByRole("textbox"), ...screen.getAllByRole("combobox")];
    expect(controls.length).toBe(14);
    for (const control of controls) {
      expect(control.closest(".liqui-glass")).not.toBeNull();
    }
    expect(screen.getByRole("button", { name: "Save" }).className).toContain("bg-[var(--ib-neutral)]");
  });
});
