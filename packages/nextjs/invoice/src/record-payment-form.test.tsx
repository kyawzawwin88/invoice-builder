import { act, fireEvent, render, screen } from "@testing-library/react";
import type { PaymentState } from "./payment-action";
import { RecordPayment } from "./record-payment-form";

const input = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
const type = (label: string, value: string) => fireEvent.change(input(label), { target: { value } });
const submit = async () => act(async () => void fireEvent.click(screen.getByRole("button", { name: "Record payment" })));

async function enterAndSubmit() {
  type("Amount", "12.50");
  type("Payment date", "2026-03-10");
  type("Reference", "TX-1");
  await submit();
}

const answering = (state: PaymentState) => vi.fn().mockResolvedValue(state);
const entered = () => [input("Amount").value, input("Payment date").value, input("Reference").value];

describe("RecordPayment", () => {
  it("offers labelled fields with the remaining balance", () => {
    render(<RecordPayment action={vi.fn()} balanceDue={10000} currency="USD" />);
    expect(screen.getByRole("region", { name: "Record payment" })).toBeTruthy();
    expect(screen.getByText("Remaining balance: $100.00")).toBeTruthy();
    expect(input("Payment date").type).toBe("date");
    expect(input("Amount").getAttribute("aria-invalid")).toBeNull();
  });

  it("offers nothing on an invoice that takes no payment", () => {
    const { container } = render(<RecordPayment action={vi.fn()} currency="USD" />);
    expect(container.innerHTML).toBe("");
  });

  it("submits the fields and clears them once recorded", async () => {
    const action = answering({ recorded: true });
    render(<RecordPayment action={action} balanceDue={10000} currency="USD" />);
    await enterAndSubmit();
    const data = action.mock.calls[0]![1] as FormData;
    expect(Object.fromEntries(data)).toEqual({ amount: "12.50", date: "2026-03-10", reference: "TX-1" });
    expect(screen.getByRole("status").textContent).toBe("Payment recorded.");
    expect(entered()).toEqual(["", "", ""]);
  });

  it("keeps what was entered and ties each error to its field", async () => {
    const errors = { amount: "Too much", date: "Bad date", reference: "Missing" };
    render(<RecordPayment action={answering({ errors })} balanceDue={10000} currency="USD" />);
    await enterAndSubmit();
    expect(entered()).toEqual(["12.50", "2026-03-10", "TX-1"]);
    for (const [label, message] of [["Amount", "Too much"], ["Payment date", "Bad date"], ["Reference", "Missing"]] as const) {
      expect(input(label).getAttribute("aria-invalid")).toBe("true");
      expect(document.getElementById(input(label).getAttribute("aria-describedby")!)?.textContent).toBe(message);
    }
  });

  it.each([
    ["draft", "The payment was not recorded because the invoice has not been issued."],
    ["void", "The payment was not recorded because the invoice is void."],
    ["paid", "The payment was not recorded because the invoice is already paid."],
    ["duplicate", "This payment was already recorded, so it was not added again."],
    ["failed", "The payment could not be recorded. Reload the page and try again."],
  ] as const)("says why a %s refusal happened, keeping what was entered", async (refused, message) => {
    render(<RecordPayment action={answering({ refused })} balanceDue={10000} currency="USD" />);
    await enterAndSubmit();
    expect(screen.getByRole("alert").textContent).toBe(message);
    expect(entered()).toEqual(["12.50", "2026-03-10", "TX-1"]);
  });

  it("keeps showing the outcome once the page stops taking payments", async () => {
    const action = answering({ recorded: true });
    const { rerender } = render(<RecordPayment action={action} balanceDue={1250} currency="USD" />);
    await enterAndSubmit();
    rerender(<RecordPayment action={action} currency="USD" />);
    expect(screen.getByRole("status").textContent).toBe("Payment recorded.");
    expect(screen.queryByRole("button", { name: "Record payment" })).toBeNull();
    expect(screen.queryByText(/Remaining balance/)).toBeNull();
  });
});
