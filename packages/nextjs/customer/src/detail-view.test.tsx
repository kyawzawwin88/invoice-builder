import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { escapeDialog, findConfirmDialog, pressInDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
import { CustomerDetail } from "./detail-view";
import { base, noop } from "./detail-view-test-support";
import { EN } from "./locale-test-support";

vi.mock("next/navigation", () => import("@invoice-builder/nextjs-app-shell/vitest-navigation"));

describe("CustomerDetail actions and notices", () => {
  it("shows an upgrade prompt after an unarchive was refused by the plan limit", () => {
    const { rerender } = render(<CustomerDetail locale={EN} {...base} archived />);
    expect(screen.queryByRole("alert")).toBeNull();
    rerender(<CustomerDetail locale={EN} {...base} archived limitReached />);
    expect(screen.getByRole("alert").textContent).toMatch(/active customer limit.*Upgrade your plan/s);
    expect(screen.getByRole("button", { name: "Unarchive customer" })).toBeTruthy();
  });

  it("shows Active with an Archive control and no delete when none is offered", () => {
    render(<CustomerDetail locale={EN} {...base} />);
    expect(screen.getByText("Status: Active")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Archive customer" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Unarchive customer" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete customer" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows Archived with an Unarchive control and a delete control when offered", () => {
    render(<CustomerDetail locale={EN} {...base} archived deleteAction={noop} />);
    expect(screen.getByText("Status: Archived")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Unarchive customer" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Archive customer" })).toBeNull();
    expect(screen.getByRole("button", { name: "Delete customer" })).toBeTruthy();
  });
});

describe("CustomerDetail confirmations", () => {
  it("deletes only after the user confirms", async () => {
    const deleteAction = vi.fn(noop);
    render(<CustomerDetail locale={EN} {...base} archived deleteAction={deleteAction} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete customer" }));
    expect((await findConfirmDialog()).textContent).toContain("Delete Acme Ltd?");
    await pressInDialog("Cancel");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Delete customer" }));
    await escapeDialog();
    expect(deleteAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete customer" }));
    await pressInDialog("Delete");
    await waitFor(() => expect(deleteAction).toHaveBeenCalledOnce());
  });

  it("archives only after the user confirms", async () => {
    const archiveAction = vi.fn(noop);
    render(<CustomerDetail locale={EN} {...base} archiveAction={archiveAction} />);
    fireEvent.click(screen.getByRole("button", { name: "Archive customer" }));
    expect((await findConfirmDialog()).textContent).toContain("Archive Acme Ltd?");
    expect(archiveAction).not.toHaveBeenCalled();
    await pressInDialog("Cancel");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Archive customer" }));
    await escapeDialog();
    expect(archiveAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Archive customer" }));
    await pressInDialog("Archive");
    await waitFor(() => expect(archiveAction).toHaveBeenCalledOnce());
  });

  it("unarchives directly without a confirmation", async () => {
    const unarchiveAction = vi.fn(noop);
    render(<CustomerDetail locale={EN} {...base} archived unarchiveAction={unarchiveAction} />);
    fireEvent.click(screen.getByRole("button", { name: "Unarchive customer" }));
    await waitFor(() => expect(unarchiveAction).toHaveBeenCalledOnce());
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("explains a refused delete", () => {
    render(<CustomerDetail locale={EN} {...base} deleteRefused />);
    expect(screen.getByRole("alert").textContent).toMatch(/has invoices.*Archive/);
  });
});
