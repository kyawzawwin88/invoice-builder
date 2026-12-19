import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CustomerForm } from "./form";
import { EMPTY_VALUES, type FieldValues } from "./validation";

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
});
