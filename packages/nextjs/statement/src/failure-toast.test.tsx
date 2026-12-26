// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { pressInDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
import type { StatementActionState } from "./actions";
import { StatementPanel } from "./panel";
import type { StatementView } from "./service";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const REASON = "The email could not be sent";
const STORED = `Sending the statement failed. ${REASON}.`;

const view = (overrides: Partial<StatementView> = {}): StatementView => ({
  id: "s1",
  status: "generated",
  customerName: "Acme",
  balances: [{ currency: "USD", amount: 0 }],
  invoices: [],
  requestedAt: new Date("2026-03-01T10:00:00Z"),
  hasPdf: true,
  ...overrides,
});
const failed = (overrides: Partial<StatementView> = {}) =>
  view({ status: "failed", failureStage: "sending", failureMessage: REASON, ...overrides });

/** Renders the panel with actions that settle only when the test says so. */
function setup(initial: StatementView | null) {
  let resolve: (result: StatementActionState) => void = () => {};
  const action = () => new Promise<StatementActionState>((done) => (resolve = done));
  const panel = (statement: StatementView | null) => (
    <StatementPanel
      data={{ statement, recipient: "ap@acme.test", lastSent: null }}
      downloadHref="/x"
      generateAction={action}
      retryAction={action}
      sendAction={action}
    />
  );
  const { rerender } = render(panel(initial));
  return {
    refresh: (statement: StatementView | null) => rerender(panel(statement)),
    settle: (error?: string) => act(async () => resolve(error ? { error } : undefined)),
  };
}

const press = (name: string) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));
async function send() {
  await press("Email statement");
  await pressInDialog("Send email");
}
const alerts = () => screen.queryAllByRole("alert").map((alert) => alert.textContent);
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

describe("statement Toast, one failure reported twice", () => {
  it("shows one Toast when the action settles before the stored failure arrives", async () => {
    const panel = setup(view());
    await send();
    await panel.settle(REASON);
    expect(alerts()).toEqual([REASON]);
    const first = screen.getByRole("alert");
    panel.refresh(failed());
    expect(alerts()).toEqual([STORED]);
    expect(screen.getByRole("alert")).toBe(first);
    expect(screen.getByRole("region").textContent).not.toContain(REASON);
  });

  it("shows one Toast when the stored failure arrives first and replaces the button", async () => {
    const panel = setup(view());
    await send();
    panel.refresh(failed());
    const first = screen.getByRole("alert");
    expect(screen.queryByRole("button", { name: "Email statement" })).toBeNull();
    await panel.settle(REASON);
    expect(alerts()).toEqual([STORED]);
    expect(screen.getByRole("alert")).toBe(first);
  });

  it("shows one Toast when both arrive in the same render", async () => {
    const panel = setup(view());
    await send();
    await act(async () => {
      await panel.settle(REASON);
      panel.refresh(failed());
    });
    expect(alerts()).toEqual([STORED]);
  });

  it("stays closed when the second report follows a dismissal", async () => {
    const panel = setup(view());
    await send();
    await panel.settle(REASON);
    await press("Dismiss");
    panel.refresh(failed());
    expect(alerts()).toEqual([]);
  });
});

describe("statement Toast, repeated and dismissed failures", () => {
  it("shows a new Toast with a new timer when Retry fails the same way", async () => {
    const panel = setup(failed());
    const first = screen.getByRole("alert");
    await wait(4000);
    await press("Retry");
    await panel.settle(REASON);
    panel.refresh(failed());
    expect(alerts()).toEqual([STORED]);
    expect(screen.getByRole("alert")).not.toBe(first);
    await wait(4000);
    expect(alerts()).toEqual([STORED]);
    await wait(2000);
    expect(alerts()).toEqual([]);
  });

  it("shows it again after the earlier Toast was dismissed, but not after an equal refresh", async () => {
    const panel = setup(failed());
    await press("Dismiss");
    panel.refresh(failed());
    expect(alerts()).toEqual([]);
    expect(screen.getByText("Failed")).toBeTruthy();
    await press("Retry");
    await panel.settle(REASON);
    expect(alerts()).toEqual([STORED]);
  });

  it("shows one new Toast when a retried generation cannot be queued again", async () => {
    const reason = "The statement could not be queued for generation";
    const generation = (at: string) =>
      failed({ failureStage: "generation", failureMessage: reason, requestedAt: new Date(at) });
    const stored = `Generating the statement failed. ${reason}.`;
    const panel = setup(generation("2026-03-01T10:00:00Z"));
    const first = screen.getByRole("alert");
    await press("Retry");
    await panel.settle(reason);
    const second = screen.getByRole("alert");
    expect(second).not.toBe(first);
    expect(alerts()).toEqual([stored]);
    panel.refresh(generation("2026-03-01T11:00:00Z"));
    expect(alerts()).toEqual([stored]);
    expect(screen.getByRole("alert")).toBe(second);
  });

  it("shows a new Toast when a retried generation fails again", async () => {
    const generation = (at: string) =>
      failed({ failureStage: "generation", failureMessage: "Could not render", requestedAt: new Date(at) });
    const panel = setup(generation("2026-03-01T10:00:00Z"));
    await press("Dismiss");
    await press("Retry");
    panel.refresh(generation("2026-03-01T11:00:00Z"));
    await panel.settle();
    expect(alerts()).toEqual(["Generating the statement failed. Could not render."]);
  });
});

describe("statement Toast, other sources", () => {
  it("shows a generation that fails during a refresh", () => {
    const panel = setup(view({ status: "requested" }));
    expect(alerts()).toEqual([]);
    panel.refresh(failed({ failureStage: "generation", failureMessage: "Could not render" }));
    expect(alerts()).toEqual(["Generating the statement failed. Could not render."]);
  });

  it("shows an action error that has no stored failure, also over an older one", async () => {
    const panel = setup(null);
    await press("Generate statement");
    await pressInDialog("Generate");
    await panel.settle("A statement is already being generated");
    expect(alerts()).toEqual(["A statement is already being generated"]);
    panel.refresh(failed());
    expect(alerts()).toEqual([STORED]);
    await press("Retry");
    await panel.settle("There is nothing to retry");
    expect(alerts()).toEqual(["There is nothing to retry"]);
  });
});
