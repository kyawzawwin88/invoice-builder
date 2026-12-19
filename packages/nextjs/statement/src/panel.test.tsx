// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StatementPanel } from "./panel";
import type { StatementPanelData, StatementView } from "./service";

const mocks = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));

const view = (overrides: Partial<StatementView> = {}): StatementView => ({
  id: "s1",
  status: "generated",
  customerName: "Acme",
  currency: "USD",
  balance: 150,
  invoices: [
    { id: "i1", createdAt: "2026-01-05", status: "overdue", amount: 100 },
    { id: "i3", createdAt: "2026-02-10", status: "due-soon", amount: 50 },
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

function show(data: StatementPanelData, handlers = actions()) {
  render(<StatementPanel data={data} downloadHref="/customers/c1/statement/pdf" {...handlers} />);
  return handlers;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("StatementPanel", () => {
  it("offers to generate when there is no statement yet", async () => {
    const handlers = show({ statement: null, recipient: "ap@acme.test" });
    fireEvent.click(screen.getByRole("button", { name: "Generate statement" }));
    await waitFor(() => expect(handlers.generateAction).toHaveBeenCalledOnce());
    expect(screen.queryByRole("button", { name: /Email/ })).toBeNull();
  });

  it("lists every open invoice with its status and the total balance, and offers download and send", async () => {
    const handlers = show({ statement: view(), recipient: "ap@acme.test" });
    expect(screen.getByText("Ready")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("ready to download or email");
    expect(screen.getByText("$150.00")).toBeTruthy();
    expect(screen.getByText("Overdue").className).toContain("ib-badge--critical");
    expect(screen.getByText("Due soon").className).toContain("ib-badge--warning");
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(screen.getByRole("link", { name: "Download PDF" }).getAttribute("href")).toBe("/customers/c1/statement/pdf");
    fireEvent.click(screen.getByRole("button", { name: "Email to ap@acme.test" }));
    await waitFor(() => expect(handlers.sendAction).toHaveBeenCalledOnce());
    expect(screen.getByRole("button", { name: "Generate new statement" })).toBeTruthy();
  });

  it("shows when there are no open invoices", () => {
    show({ statement: view({ invoices: [], balance: 0 }), recipient: null });
    expect(screen.getByText("No open invoices")).toBeTruthy();
  });

  it("disables sending with an explanation when the customer has no email", () => {
    show({ statement: view(), recipient: null });
    expect(screen.queryByRole("button", { name: /Email/ })).toBeNull();
    expect(screen.getByRole("note").textContent).toContain("Add a contact or an email address");
  });

  it("says who a sent statement went to and allows sending again", () => {
    show({ statement: view({ status: "sent", sentTo: "ap@acme.test" }), recipient: "ap@acme.test" });
    expect(screen.getByRole("status").textContent).toBe("Emailed to ap@acme.test.");
    expect(screen.getByRole("button", { name: "Send again to ap@acme.test" })).toBeTruthy();
  });

  it("announces a failed generation as an alert with a Retry action", async () => {
    const handlers = show({
      statement: view({ status: "failed", failureStage: "generation", failureMessage: "Could not render", hasPdf: false }),
      recipient: "ap@acme.test",
    });
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe("Generating the statement failed. Could not render.");
    expect(screen.getByText("Failed").className).toContain("ib-badge--critical");
    expect(screen.queryByRole("link", { name: "Download PDF" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Generate new statement" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(handlers.retryAction).toHaveBeenCalledOnce());
  });

  it("keeps the PDF downloadable when only sending failed", () => {
    show({
      statement: view({ status: "failed", failureStage: "sending", failureMessage: "The email could not be sent" }),
      recipient: "ap@acme.test",
    });
    expect(screen.getByRole("alert").textContent).toBe("Sending the statement failed. The email could not be sent.");
    expect(screen.getByRole("link", { name: "Download PDF" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("shows an action error beside the button", async () => {
    const handlers = actions();
    handlers.sendAction.mockResolvedValue({ error: "This customer has no email address" });
    show({ statement: view(), recipient: "ap@acme.test" }, handlers);
    fireEvent.click(screen.getByRole("button", { name: "Email to ap@acme.test" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("This customer has no email address"));
  });

  it("refreshes itself while the statement is generating and stops when it is done", () => {
    vi.useFakeTimers();
    const { unmount } = render(
      <StatementPanel data={{ statement: view({ status: "requested", hasPdf: false }), recipient: null }} downloadHref="/x" {...actions()} />,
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
      <StatementPanel data={{ statement: view(), recipient: null }} downloadHref="/x" {...actions()} />,
    );
    act(() => {
      vi.advanceTimersByTime(9000);
    });
    expect(mocks.refresh).not.toHaveBeenCalled();
    rerender(<StatementPanel data={{ statement: view({ status: "sending" }), recipient: "a@b.co" }} downloadHref="/x" {...actions()} />);
    expect(screen.getByRole("status").textContent).toBe("Sending the statement email.");
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
});
