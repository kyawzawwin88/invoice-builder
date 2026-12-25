import { act, fireEvent, render, screen } from "@testing-library/react";
import type { VoidState } from "./void-action";
import { VoidInvoice } from "./void-form";

const press = async (name: string) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const reason = () => screen.getByLabelText("Reason for voiding") as HTMLTextAreaElement;
const answering = (state: VoidState) => vi.fn().mockResolvedValue(state);

async function enterAndConfirm() {
  fireEvent.change(reason(), { target: { value: "Mistake" } });
  await press("Void invoice");
  await press("Void");
}

describe("VoidInvoice", () => {
  it("asks for a required, limited reason and voids once, only after the confirmation", async () => {
    const action = answering(undefined);
    render(<VoidInvoice action={action} voidable />);
    expect(reason().required).toBe(true);
    expect(reason().maxLength).toBe(500);
    fireEvent.change(reason(), { target: { value: "Mistake" } });
    await press("Void invoice");
    expect(screen.getByRole("alertdialog", { name: "Void invoice?" })).toBeTruthy();
    expect(action).not.toHaveBeenCalled();
    await press("Void");
    expect(action).toHaveBeenCalledTimes(1);
    expect((action.mock.calls[0]![1] as FormData).get("reason")).toBe("Mistake");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("voids nothing when the confirmation is cancelled", async () => {
    const action = vi.fn();
    render(<VoidInvoice action={action} voidable />);
    fireEvent.change(reason(), { target: { value: "Mistake" } });
    await press("Void invoice");
    await press("Cancel");
    expect(action).not.toHaveBeenCalled();
  });

  it("offers nothing on an invoice that cannot be voided", () => {
    const { container } = render(<VoidInvoice action={vi.fn()} voidable={false} />);
    expect(container.innerHTML).toBe("");
  });

  it("keeps the reason and ties the error to the field", async () => {
    render(<VoidInvoice action={answering({ error: "Reason is required" })} voidable />);
    await enterAndConfirm();
    expect(reason().value).toBe("Mistake");
    expect(reason().getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(reason().getAttribute("aria-describedby")!)?.textContent).toBe("Reason is required");
  });

  it.each([
    ["draft", "The invoice was not voided because it has not been issued."],
    ["void", "The invoice was already void, so nothing was changed."],
    ["paid", "The invoice was not voided because it is paid."],
    ["has-payments", "The invoice was not voided because a payment is recorded on it."],
    ["failed", "The invoice could not be voided. Reload the page and try again."],
  ] as const)("keeps showing a %s refusal once the page stops offering the action", async (refused, message) => {
    const action = answering({ refused });
    const { rerender } = render(<VoidInvoice action={action} voidable />);
    await enterAndConfirm();
    rerender(<VoidInvoice action={action} voidable={false} />);
    expect(screen.getByRole("alert").textContent).toBe(message);
    expect(screen.queryByRole("button", { name: "Void invoice" })).toBeNull();
  });
});
