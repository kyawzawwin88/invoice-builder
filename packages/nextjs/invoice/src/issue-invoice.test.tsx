import { act, fireEvent, render, screen } from "@testing-library/react";
import { IssueInvoice } from "./issue-invoice";

const press = async (name: string) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));

async function confirmIssue() {
  await press("Issue invoice");
  await press("Issue");
}

describe("IssueInvoice", () => {
  it("issues once, only after the confirmation", async () => {
    const action = vi.fn().mockResolvedValue(undefined);
    render(<IssueInvoice action={action} ready />);
    await press("Issue invoice");
    expect(screen.getByRole("alertdialog", { name: "Issue invoice?" })).toBeTruthy();
    expect(action).not.toHaveBeenCalled();
    await press("Issue");
    expect(action).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("issues nothing when the confirmation is cancelled", async () => {
    const action = vi.fn();
    render(<IssueInvoice action={action} ready />);
    await press("Issue invoice");
    await press("Cancel");
    expect(action).not.toHaveBeenCalled();
  });

  it("offers nothing on an invoice that is not ready", () => {
    const { container } = render(<IssueInvoice action={vi.fn()} ready={false} />);
    expect(container.innerHTML).toBe("");
  });

  it.each([
    ["incomplete", "The invoice was not issued. Fix what is listed under Before you can issue."],
    ["not-draft", "The invoice was not issued because it is no longer a draft."],
  ] as const)("keeps showing a %s refusal once the page stops offering the action", async (refused, message) => {
    const action = vi.fn().mockResolvedValue({ refused });
    const { rerender } = render(<IssueInvoice action={action} ready />);
    await confirmIssue();
    rerender(<IssueInvoice action={action} ready={false} />);
    expect(screen.getByRole("alert").textContent).toBe(message);
    expect(screen.queryByRole("button", { name: "Issue invoice" })).toBeNull();
  });

  it.each(["failed", "incomplete"] as const)("offers a retry after a %s refusal on a draft that is still ready", async (refused) => {
    render(<IssueInvoice action={vi.fn().mockResolvedValue({ refused })} ready />);
    await confirmIssue();
    expect(screen.getByRole("alert").textContent).toBe("The invoice could not be issued. Reload the page and try again.");
    expect(screen.getByRole("button", { name: "Issue invoice" })).toBeTruthy();
  });
});
