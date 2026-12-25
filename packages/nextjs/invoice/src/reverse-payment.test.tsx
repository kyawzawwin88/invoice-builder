import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { PaymentHistorySection } from "./payment-history";
import type { PaymentEntry } from "./payment-store";
import type { ReversalState } from "./reversal-action";
import { paymentKeyOf } from "./reversal-rules";

const day = (text: string) => new Date(`${text}T00:00:00Z`);
const payment = (reference: string) => ({ amount: 4000, date: day("2026-03-10"), reference });
const reversal = { ...payment("TX-1"), amount: -4000, reason: "Wrong invoice", at: day("2026-03-20") };
const entries: PaymentEntry[] = [reversal, payment("TX-1"), payment("TX-2"), payment("TX-3")];

const section = (action: (state: ReversalState, data: FormData) => Promise<ReversalState>, payments = entries) => (
  <PaymentHistorySection
    history={{ payments, totalPaid: 8000, remaining: 2000, markedPaid: false }}
    currency="USD"
    reversePayment={action}
  />
);

const press = async (name: string) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const reason = (reference = "TX-2") => screen.getByLabelText(`Reason for reversing ${reference}`) as HTMLInputElement;
const answering = (state: ReversalState) => vi.fn().mockResolvedValue(state);

async function enterAndConfirm() {
  fireEvent.change(reason(), { target: { value: "Mistake" } });
  await press("Reverse payment TX-2");
  await press("Reverse");
}

describe("reversing from the payment history", () => {
  it("shows each entry, with Reverse only on payments that are not reversed", () => {
    render(section(vi.fn()));
    const rows = within(screen.getByRole("table", { name: "Payments" })).getAllByRole("row").slice(1);
    expect(rows.map((row) => row.querySelector("th")?.textContent)).toEqual(["Reversal of TX-1", "TX-1", "TX-2", "TX-3"]);
    expect(rows[1]!.textContent).toBe("TX-1Mar 10, 2026$40.00");
    expect(rows[0]!.textContent).toBe("Reversal of TX-1Mar 20, 2026-$40.00Wrong invoice");
    expect(screen.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual([
      "Reverse payment TX-2",
      "Reverse payment TX-3",
    ]);
    expect(reason().required).toBe(true);
    expect(reason().maxLength).toBe(200);
  });

  it("reverses once, only after the confirmation", async () => {
    const action = answering({ reversed: true });
    render(section(action));
    fireEvent.change(reason(), { target: { value: "Mistake" } });
    await press("Reverse payment TX-2");
    expect(screen.getByRole("alertdialog", { name: "Reverse payment TX-2?" })).toBeTruthy();
    expect(action).not.toHaveBeenCalled();
    await press("Reverse");
    expect(action).toHaveBeenCalledTimes(1);
    const data = action.mock.calls[0]![1] as FormData;
    expect([data.get("payment"), data.get("reason")]).toEqual([paymentKeyOf(payment("TX-2")), "Mistake"]);
    expect(screen.getByRole("status").textContent).toBe("Payment reversed.");
  });

  it("keeps the reason and ties the error to that payment's field only", async () => {
    const action = answering({ error: "Reason is required", payment: paymentKeyOf(payment("TX-2")) });
    render(section(action));
    await enterAndConfirm();
    expect(reason().value).toBe("Mistake");
    expect(reason().getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(reason().getAttribute("aria-describedby")!)?.textContent).toBe("Reason is required");
    expect(reason("TX-3").getAttribute("aria-invalid")).toBeNull();
  });

  it.each([
    ["already-reversed", "This payment was already reversed, so nothing was changed."],
    ["failed", "The payment could not be reversed. Reload the page and try again."],
  ] as const)("keeps showing a %s refusal once the row stops offering the action", async (refused, message) => {
    const action = answering({ refused });
    const { rerender } = render(section(action));
    await enterAndConfirm();
    rerender(section(action, [{ ...reversal, reference: "TX-2" }, payment("TX-2")]));
    expect(screen.getByRole("alert").textContent).toBe(message);
    expect(screen.queryByRole("button")).toBeNull();
  });

});
