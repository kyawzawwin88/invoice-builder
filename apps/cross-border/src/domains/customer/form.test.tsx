import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CustomerForm } from "./form";
import { EMPTY_VALUES, readFields, type FieldValues } from "./validation";

const initial: FieldValues = { ...EMPTY_VALUES, name: "Acme", defaultCurrency: "EUR" };

describe("CustomerForm", () => {
  it("renders every field with its initial value and a submit button", () => {
    render(<CustomerForm action={async () => undefined} initial={initial} submitLabel="Save" />);
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Acme");
    expect((screen.getByLabelText("Default currency") as HTMLSelectElement).value).toBe("EUR");
    expect(
      (screen.getByLabelText("Default payment terms (days net)") as HTMLInputElement).value,
    ).toBe("30");
    expect(screen.getByLabelText("Billing email").getAttribute("type")).toBe("email");
    expect(screen.getByLabelText("Tax ID")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("shows errors beside fields and keeps the entered values", async () => {
    const action = vi.fn(async (_state: unknown, data: FormData) => ({
      values: { ...EMPTY_VALUES, name: String(data.get("name")) },
      errors: { billingEmail: "Billing email is required", defaultCurrency: "Choose a currency" },
    }));
    render(<CustomerForm action={action} initial={initial} submitLabel="Save" />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Typed" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(2));
    const email = screen.getByLabelText("Billing email");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(email.getAttribute("aria-describedby")).toBe("billingEmail-error");
    expect(screen.getByText("Billing email is required").id).toBe("billingEmail-error");
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Typed");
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

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Renamed" } });
    fireEvent.change(screen.getByLabelText("Tax ID"), { target: { value: "TX-9" } });
    fireEvent.change(screen.getByLabelText("Default currency"), { target: { value: "JPY" } });
    fireEvent.change(screen.getByLabelText("Default payment terms (days net)"), {
      target: { value: "45" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("status");

    await waitFor(() => {
      expect((screen.getByLabelText("Default currency") as HTMLSelectElement).value).toBe("JPY");
    });
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Renamed");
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
      expect((screen.getByLabelText("Default currency") as HTMLSelectElement).value).toBe("JPY");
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
          created: { id: "c1", name: "A", currency: "USD", paymentTerms: "30", billingAddress: "x" },
        })}
        initial={EMPTY_VALUES}
        submitLabel="Add"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect((await screen.findByRole("status")).textContent).toBe("Customer added");
  });
});
