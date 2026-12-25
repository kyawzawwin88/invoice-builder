import { act, fireEvent, render, screen } from "@testing-library/react";
import { chooseMenuItem } from "@invoice-builder/nextjs-app-shell/vitest-menu";
import type { SetPaused } from "./pause-control";
import { RecurringInvoices } from "./recurring-list";
import { EMPTY_SCHEDULE, EMPTY_TEMPLATE, type ScheduleItem } from "./schedule-form";

vi.mock("next/navigation", () => import("@invoice-builder/nextjs-app-shell/vitest-navigation"));

const hosting: ScheduleItem = {
  id: "s1",
  title: "Hosting",
  summary: "USD 42.00 · Every month · Due now",
  paused: false,
  values: { ...EMPTY_SCHEDULE, name: "Hosting", amount: "42.00", nextDue: "2026-03-15" },
};
const support: ScheduleItem = { ...hosting, id: "s2", title: "Support", paused: true };

const page = (pauseAction: SetPaused, items: readonly ScheduleItem[] = [hosting, support]) => (
  <RecurringInvoices
    items={items}
    blank={EMPTY_TEMPLATE}
    saveAction={async () => undefined}
    removeAction={async () => undefined}
    pauseAction={pauseAction}
  />
);
const row = (title: string) => screen.getByText(title, { selector: "strong" }).closest("button")!;
const openMenu = async (title: string) => {
  await act(async () => fireEvent.click(row(title)));
  return (await screen.findAllByRole("menuitem")).map((item) => item.textContent);
};

beforeEach(() => window.history.replaceState(null, "", "/customers/1"));

describe("pause and resume from the list", () => {
  it("offers Pause on an active schedule and Resume on a paused one", async () => {
    const { unmount } = render(page(async () => ({})));
    expect(await openMenu("Hosting")).toEqual(["Edit", "Pause", "Remove"]);
    unmount();
    render(page(async () => ({})));
    expect(await openMenu("Support")).toEqual(["Edit", "Resume", "Remove"]);
  });

  it.each([
    ["Hosting", "Pause", "Pausing…", "s1", true],
    ["Support", "Resume", "Resuming…", "s2", false],
  ])("sends %s's %s without opening its form, and takes no other until it is done", async (title, label, busy, id, paused) => {
    let finish = () => {};
    const action = vi.fn<SetPaused>(() => new Promise((resolve) => (finish = () => resolve({}))));
    render(page(action));
    await chooseMenuItem(row(title), label);
    expect(action).toHaveBeenCalledExactlyOnceWith(id, paused);
    expect(row(title).textContent).toContain(busy);
    expect(window.location.search).toBe("");
    expect(await openMenu(title)).toEqual(["Edit", "Remove"]);
    await act(async () => finish());
    expect(row(title).textContent).not.toContain(busy);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps what was typed in the open form", async () => {
    window.history.replaceState(null, "", "/customers/1?schedule=s1");
    const { rerender } = render(page(async () => ({})));
    fireEvent.change(screen.getByLabelText(/Amount \(/), { target: { value: "7.00" } });
    await chooseMenuItem(row("Hosting"), "Pause");
    rerender(page(async () => ({}), [{ ...hosting, paused: true }, support]));
    expect((screen.getByLabelText(/Amount \(/) as HTMLInputElement).value).toBe("7.00");
    expect(row("Hosting").textContent).toContain("Paused");
  });

  it("says that a schedule no longer exists, also after it left the list", async () => {
    const action = async () => ({ error: "This recurring invoice no longer exists" });
    const { rerender } = render(page(action));
    await chooseMenuItem(row("Support"), "Resume");
    rerender(page(action, [hosting]));
    expect(screen.getByRole("alert").textContent).toBe("“Support” was not resumed: This recurring invoice no longer exists");
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says when the request failed", async () => {
    render(page(() => Promise.reject(new Error("offline"))));
    await chooseMenuItem(row("Hosting"), "Pause");
    expect(screen.getByRole("alert").textContent).toBe("“Hosting” was not paused. Try again.");
  });
});
