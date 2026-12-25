// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { escapeDialog, findConfirmDialog, pressInDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
import { StatementPanel } from "./panel";
import type { StatementPanelData, StatementView } from "./service";

const mocks = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));

const view = (overrides: Partial<StatementView> = {}): StatementView => ({
  id: "s1",
  status: "generated",
  customerName: "Acme",
  balances: [{ currency: "USD", amount: 15000 }],
  invoices: [
    { id: "i1", createdAt: "2026-01-05", status: "overdue", currency: "USD", amount: 10000 },
    { id: "i3", createdAt: "2026-02-10", status: "due-soon", currency: "USD", amount: 5000 },
  ],
  requestedAt: new Date("2026-03-01T10:00:00Z"),
  hasPdf: true,
  ...overrides,
});

const actions = () => ({
  generateAction: vi.fn().mockResolvedValue(undefined),
  retryAction: vi.fn().mockResolvedValue(undefined),
  sendAction: vi.fn().mockResolvedValue(undefined),
});

const sendFailed = (overrides: Partial<StatementView> = {}) =>
  view({ status: "failed", failureStage: "sending", failureMessage: "The email could not be sent", ...overrides });

const LAST_SENT = { at: new Date("2026-03-02T10:00:00Z"), to: "ap@acme.test" };

function show(data: Omit<StatementPanelData, "lastSent"> & Partial<StatementPanelData>, handlers = actions()) {
  render(<StatementPanel data={{ lastSent: null, ...data }} downloadHref="/customers/c1/statement/pdf" {...handlers} />);
  return handlers;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("StatementPanel", () => {
  it("offers to generate when there is no statement yet", async () => {
    const handlers = show({ statement: null, recipient: "ap@acme.test" });
    fireEvent.click(screen.getByRole("button", { name: "Generate statement" }));
    expect((await findConfirmDialog()).textContent).toContain("Generate statement?");
    await pressInDialog("Cancel");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(handlers.generateAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Generate statement" }));
    await pressInDialog("Generate");
    await waitFor(() => expect(handlers.generateAction).toHaveBeenCalledOnce());
    expect(screen.queryByRole("button", { name: /Email|Send/ })).toBeNull();
  });

  it("sums up the statement and offers download, email and a new statement", async () => {
    const handlers = show({ statement: view(), recipient: "ap@acme.test" });
    expect(screen.getByText("Ready")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("Ready to download or email. Not sent yet.");
    expect(screen.getByText("Covers 2 open invoices, $150.00 in total. Emails go to ap@acme.test.")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByRole("link", { name: "Download PDF" }).getAttribute("href")).toBe("/customers/c1/statement/pdf");
    fireEvent.click(screen.getByRole("button", { name: "Email statement" }));
    expect((await findConfirmDialog()).textContent).toContain("The statement is emailed to ap@acme.test.");
    await escapeDialog();
    expect(handlers.sendAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Email statement" }));
    await pressInDialog("Send email");
    await waitFor(() => expect(handlers.sendAction).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole("button", { name: "Generate new statement" }));
    expect((await findConfirmDialog()).textContent).toContain("Generate a new statement?");
    await pressInDialog("Cancel");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(handlers.generateAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Generate new statement" }));
    await pressInDialog("Generate");
    await waitFor(() => expect(handlers.generateAction).toHaveBeenCalledOnce());
  });
});

describe("StatementPanel summary", () => {
  it("says what the statement covers when there is little on it", () => {
    show({ statement: view({ invoices: [], balances: [{ currency: "USD", amount: 0 }] }), recipient: "ap@acme.test", lastSent: LAST_SENT });
    expect(screen.getByText("No open invoices on it.")).toBeTruthy();
    cleanup();
    show({ statement: view({ invoices: view().invoices.slice(1), balances: [{ currency: "USD", amount: 5000 }] }), recipient: null });
    expect(screen.getByText("Covers 1 open invoice, $50.00 in total.")).toBeTruthy();
  });

  it("shows each currency's balance and no combined total", () => {
    const balances = [
      { currency: "USD", amount: 6000 },
      { currency: "JPY", amount: 5000 },
    ];
    show({ statement: view({ balances }), recipient: null });
    expect(screen.getByText("Covers 2 open invoices, $60.00 and ¥5,000 in total.")).toBeTruthy();
  });

  it("still tells when an earlier statement was sent after a newer one was generated", () => {
    show({ statement: view(), recipient: "ap@acme.test", lastSent: LAST_SENT });
    expect(screen.getByRole("status").textContent).toBe(
      "Ready to download or email. Last sent Mar 2, 2026 to ap@acme.test.",
    );
  });

  it("disables sending with an explanation when the customer has no email", () => {
    show({ statement: view(), recipient: null });
    expect(screen.queryByRole("button", { name: /Email|Send/ })).toBeNull();
    expect(screen.getByRole("note").textContent).toContain("Add a contact or an email address");
  });

  it("says when and to whom it was sent, and where sending again goes when that changed", () => {
    show({ statement: view({ status: "sent" }), recipient: "ap@acme.test", lastSent: LAST_SENT });
    expect(screen.getByRole("status").textContent).toBe("Last sent Mar 2, 2026 to ap@acme.test.");
    expect(screen.getByRole("button", { name: "Send again" })).toBeTruthy();
    expect(screen.queryByText(/Emails go to/)).toBeNull();
    cleanup();
    show({ statement: view({ status: "sent" }), recipient: "new@acme.test", lastSent: LAST_SENT });
    expect(screen.getByText(/Emails go to new@acme.test\./)).toBeTruthy();
  });
});

describe("StatementPanel failures", () => {
  it("shows a failed generation in the Toast and offers Retry", async () => {
    const handlers = show({
      statement: view({ status: "failed", failureStage: "generation", failureMessage: "Could not render", hasPdf: false }),
      recipient: "ap@acme.test",
    });
    expect(screen.getByRole("alert").textContent).toBe("Generating the statement failed. Could not render.");
    expect(screen.getByRole("status").textContent).toBe("Press Retry to try again.");
    expect(screen.getByRole("region").textContent).not.toContain("Could not render");
    expect(screen.getByText("Failed").className).toContain("ib-badge--critical");
    expect(screen.queryByRole("link", { name: "Download PDF" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Generate new statement" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(handlers.retryAction).toHaveBeenCalledOnce());
  });

  it("keeps the PDF downloadable when only sending failed", () => {
    show({ statement: sendFailed(), recipient: "ap@acme.test" });
    expect(screen.getByRole("alert").textContent).toBe("Sending the statement failed. The email could not be sent.");
    expect(screen.getByRole("link", { name: "Download PDF" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });
});

describe("StatementPanel polling", () => {
  it("refreshes itself while the statement is generating and stops when it is done", () => {
    vi.useFakeTimers();
    const { unmount } = render(
      <StatementPanel
        data={{ statement: view({ status: "requested", hasPdf: false }), recipient: null, lastSent: null }}
        downloadHref="/x"
        {...actions()}
      />,
    );
    expect(screen.getByText("Generating")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link", { name: "Download PDF" })).toBeNull();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
    unmount();
    act(() => {
      vi.advanceTimersByTime(9000);
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it("does not poll when nothing is in flight, and shows sending as in flight", () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <StatementPanel data={{ statement: view(), recipient: null, lastSent: null }} downloadHref="/x" {...actions()} />,
    );
    act(() => {
      vi.advanceTimersByTime(9000);
    });
    expect(mocks.refresh).not.toHaveBeenCalled();
    rerender(<StatementPanel data={{ statement: view({ status: "sending" }), recipient: "a@b.co", lastSent: null }} downloadHref="/x" {...actions()} />);
    expect(screen.getByRole("status").textContent).toBe("Sending the statement email.");
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
});
