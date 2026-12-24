import { act, fireEvent, render, screen } from "@testing-library/react";
import { DeleteInvoice } from "./delete-invoice";

const press = async (name: string) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));

async function confirmDelete() {
  await press("Delete invoice");
  await press("Delete");
}

describe("DeleteInvoice", () => {
  it("deletes once, only after the confirmation", async () => {
    const action = vi.fn().mockResolvedValue(undefined);
    render(<DeleteInvoice action={action} draft />);
    await press("Delete invoice");
    expect(screen.getByRole("alertdialog", { name: "Delete invoice?" })).toBeTruthy();
    expect(action).not.toHaveBeenCalled();
    await press("Delete");
    expect(action).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("deletes nothing when the confirmation is cancelled", async () => {
    const action = vi.fn();
    render(<DeleteInvoice action={action} draft />);
    await press("Delete invoice");
    await press("Cancel");
    expect(action).not.toHaveBeenCalled();
  });

  it("offers nothing on an invoice that is not a draft", () => {
    const { container } = render(<DeleteInvoice action={vi.fn()} draft={false} />);
    expect(container.innerHTML).toBe("");
  });

  it("keeps showing a refusal once the page stops offering the action", async () => {
    const action = vi.fn().mockResolvedValue({ refused: "not-draft" });
    const { rerender } = render(<DeleteInvoice action={action} draft />);
    await confirmDelete();
    rerender(<DeleteInvoice action={action} draft={false} />);
    expect(screen.getByRole("alert").textContent).toBe("The invoice was not deleted because it is no longer a draft.");
    expect(screen.queryByRole("button", { name: "Delete invoice" })).toBeNull();
  });

  it("offers a retry after a failure", async () => {
    render(<DeleteInvoice action={vi.fn().mockResolvedValue({ refused: "failed" })} draft />);
    await confirmDelete();
    expect(screen.getByRole("alert").textContent).toBe("The invoice could not be deleted. Reload the page and try again.");
    expect(screen.getByRole("button", { name: "Delete invoice" })).toBeTruthy();
  });
});
