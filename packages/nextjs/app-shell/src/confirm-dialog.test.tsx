import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { escapeDialog, findConfirmDialog, pressInDialog } from "../vitest.confirm";
import { ConfirmSubmitButton, useConfirm } from "./confirm-dialog";

function Probe({ run, description }: Readonly<{ run: () => void; description?: string }>) {
  const { confirm, dialog } = useConfirm();
  return (
    <>
      <button type="button" onClick={() => confirm({ title: "Remove tag VIP?", description, confirmLabel: "Remove" }, run)}>
        Open
      </button>
      {dialog}
    </>
  );
}

describe("useConfirm", () => {
  it("shows nothing until asked, then names the action and moves focus into the dialog", async () => {
    render(<Probe run={vi.fn()} description="You can undo this right after." />);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    const dialog = await findConfirmDialog();
    expect(dialog.textContent).toContain("Remove tag VIP?");
    expect(dialog.textContent).toContain("You can undo this right after.");
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
  });

  it("runs the action once on confirm, and not again when asked a second time and cancelled", async () => {
    const run = vi.fn();
    render(<Probe run={run} />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    await pressInDialog("Remove");
    expect(run).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    await pressInDialog("Cancel");
    expect(run).toHaveBeenCalledOnce();
  });

  it("runs nothing on Cancel or Escape", async () => {
    const run = vi.fn();
    render(<Probe run={run} />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect((await findConfirmDialog()).querySelector("p")).toBeNull();
    await pressInDialog("Cancel");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    await escapeDialog();
    expect(run).not.toHaveBeenCalled();
  });
});

describe("ConfirmSubmitButton", () => {
  const confirmation = { title: "Delete Acme?", confirmLabel: "Delete", tone: "danger" } as const;

  it("submits its form once, only after the user confirms", async () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <ConfirmSubmitButton variant="danger" confirmation={confirmation}>
          Delete
        </ConfirmSubmitButton>
      </form>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await pressInDialog("Cancel");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await pressInDialog("Delete");
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("is the accent button unless a variant is given", () => {
    render(
      <>
        <ConfirmSubmitButton confirmation={confirmation}>Send</ConfirmSubmitButton>
        <ConfirmSubmitButton variant="glass" confirmation={confirmation}>
          Archive
        </ConfirmSubmitButton>
      </>,
    );
    expect(screen.getByRole("button", { name: "Send" }).className).toContain("bg-[var(--lq-accent)]");
    expect(screen.getByRole("button", { name: "Archive" }).className).not.toContain("bg-[var(--lq-accent)]");
  });

  it("does nothing on confirm when it is not inside a form", async () => {
    render(<ConfirmSubmitButton confirmation={confirmation}>Delete</ConfirmSubmitButton>);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await pressInDialog("Delete");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });
});
