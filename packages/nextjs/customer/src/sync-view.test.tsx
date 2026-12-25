import { render, screen, within } from "@testing-library/react";
import { optionTexts, selectInput } from "@invoice-builder/nextjs-app-shell/vitest-select";
import type { ProviderView } from "./sync-service";
import type { RunDoc } from "./sync-store";
import { SyncPanel } from "./sync-view";
import { CONFLICT_RULE } from "./views";
import { EN } from "./locale-test-support";

const actions = { connect: vi.fn(), disconnect: vi.fn(), saveMapping: vi.fn(), sync: vi.fn() };
const counts = { created: 1, updated: 2, linked: 3, unchanged: 4, conflicts: 0, failed: 0 };
const run = (over: Partial<RunDoc> = {}): RunDoc => ({
  ownerId: "u",
  provider: "xero",
  startedAt: new Date("2026-01-02T03:04:05Z"),
  finishedAt: new Date("2026-01-02T03:04:09Z"),
  status: "succeeded",
  counts,
  conflicts: [],
  errors: [],
  ...over,
});
const view = (over: Partial<ProviderView> = {}): ProviderView => ({
  id: "xero",
  label: "Xero",
  fields: { n: "Name", e: "Email" },
  configured: true,
  connected: false,
  mapping: { name: "n" },
  run: null,
  ...over,
});
const show = (providers: ProviderView[], extra: { provider?: string; notice?: string; problem?: string } = {}) =>
  render(<SyncPanel locale={EN} providers={providers} actions={actions} {...extra} />);

describe("SyncPanel", () => {
  it("always states the one-way rule and the conflict rule", () => {
    show([view()]);
    expect(screen.getByText(new RegExp(CONFLICT_RULE.slice(0, 40)))).toBeTruthy();
    expect(screen.getByText(/one way/)).toBeTruthy();
  });

  it("offers Connect for a configured provider", () => {
    show([view()]);
    expect(screen.getByRole("button", { name: "Connect Xero" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Sync now" })).toBeNull();
  });

  it("explains a provider that is not configured and offers no Connect button", () => {
    show([view({ configured: false })]);
    expect(screen.getByText(/Xero is not set up for this app/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Connect/ })).toBeNull();
  });

  it("connected: Sync now, mapping, disconnect, and no retry before any run", async () => {
    show([view({ connected: true })]);
    expect(screen.getByText("Connected")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sync now" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Disconnect Xero" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save mapping" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Retry sync" })).toBeNull();
    expect(screen.getByText("No sync yet.")).toBeTruthy();
    expect(selectInput("Name").value).toBe("n");
    expect(selectInput("Billing email").value).toBe("");
    expect(await optionTexts("Name")).toEqual(["Not synced", "Name", "Email"]);
  });

  it("a succeeded run shows its counts and no Retry", () => {
    show([view({ connected: true, run: run() })]);
    expect(screen.getByText("Succeeded")).toBeTruthy();
    expect(screen.getByText(/1 created, 2 updated, 3 linked to existing customers, 4 unchanged, 0 conflicts, 0 failed/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Retry sync" })).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("SyncPanel run results", () => {
  it("a partial run lists conflicts and failed records, and offers Retry", () => {
    const partial = run({
      status: "partial",
      counts: { ...counts, conflicts: 1, failed: 1 },
      conflicts: [{ externalId: "x1", customerId: "c1", customerName: "Acme", field: "city", local: "", provider: "Town" }],
      errors: [{ externalId: "x2", name: "Birch", message: "Enter a valid email" }],
    });
    show([view({ connected: true, run: partial })]);
    expect(screen.getByText("Partly synced")).toBeTruthy();
    expect(screen.getByText(/1 conflict,/)).toBeTruthy();
    const conflicts = screen.getByRole("table", { name: "Conflicts: your value was kept" });
    expect(within(conflicts).getByText("Acme")).toBeTruthy();
    expect(within(conflicts).getByText("City")).toBeTruthy();
    expect(within(conflicts).getByText("(empty)")).toBeTruthy();
    expect(within(conflicts).getByText("Town")).toBeTruthy();
    const failed = screen.getByRole("table", { name: "Records that failed" });
    expect(within(failed).getByText("Birch")).toBeTruthy();
    expect(within(failed).getByText("Enter a valid email")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry sync" })).toBeTruthy();
  });

  it("a conflict with an empty provider value says so", () => {
    const conflicted = run({
      counts: { ...counts, conflicts: 2 },
      conflicts: [{ externalId: "x1", customerId: "c1", customerName: "Acme", field: "city", local: "Here", provider: "" }],
    });
    show([view({ connected: true, run: conflicted })]);
    expect(screen.getByText("(empty)")).toBeTruthy();
    expect(screen.getByText(/2 conflicts/)).toBeTruthy();
  });

  it("a failed run shows its message as an alert and offers Retry", () => {
    show([view({ connected: true, run: run({ status: "failed", message: "Xero could not be reached. Try again later." }) })]);
    expect(screen.getByText("Failed")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe("Xero could not be reached. Try again later.");
    expect(screen.getByRole("button", { name: "Retry sync" })).toBeTruthy();
  });
});

describe("SyncPanel notices", () => {
  it("announces a notice or a problem for the provider the action was about", () => {
    const { unmount } = show([view()], { provider: "xero", notice: "synced" });
    expect(screen.getByRole("status").textContent).toBe("Xero sync finished. See the result below.");
    unmount();
    const second = show([view()], { provider: "xero", problem: "busy" });
    expect(screen.getByRole("alert").textContent).toBe("A Xero sync is already running. Wait for it to finish.");
    second.unmount();
    show([view()], { provider: "xero", problem: "mapping-incomplete" });
    expect(screen.getByRole("alert").textContent).toContain("Map both Name and Billing email");
  });

  it("ignores an unknown provider, notice or problem from the URL", () => {
    for (const extra of [
      { provider: "evil", notice: "synced" },
      { provider: "xero", notice: "<b>x</b>" },
      { provider: "xero", problem: "toString" },
      { provider: "xero" },
      {},
    ]) {
      const { unmount } = show([view()], extra);
      expect(screen.queryByRole("status")).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();
      unmount();
    }
  });
});
