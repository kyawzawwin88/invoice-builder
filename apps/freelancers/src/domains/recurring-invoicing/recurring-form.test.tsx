import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { escapeDialog, findConfirmDialog, pressInDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
import { chooseMenuItem } from "@invoice-builder/nextjs-app-shell/vitest-menu";
import { chooseOption, selectInput } from "@invoice-builder/nextjs-app-shell/vitest-select";
import { RecurringInvoices } from "./recurring-list";
import type { SaveSchedule } from "./recurring-form";
import { EMPTY_TEMPLATE, type ScheduleItem } from "./schedule-form";

vi.mock("next/navigation", () => import("@invoice-builder/nextjs-app-shell/vitest-navigation"));

const hosting: ScheduleItem = {
  id: "s1",
  title: "Hosting",
  summary: "USD 42.00 · Every month · Next Mar 15, 2026",
  paused: false,
  values: { name: "Hosting", amount: "42.00", currency: "USD", intervalMonths: "1", nextDue: "2026-03-15", status: "active" },
};
const support: ScheduleItem = {
  ...hosting,
  id: "s2",
  title: "Support",
  summary: "EUR 99.00 · Every 3 months",
  paused: true,
  values: { ...hosting.values, name: "Support", currency: "EUR", status: "paused" },
};

const removeAction = vi.fn(async (id: string) => void id);
const page = (saveAction: SaveSchedule, items: readonly ScheduleItem[] = [hosting, support]) => (
  <RecurringInvoices items={items} blank={EMPTY_TEMPLATE} saveAction={saveAction} removeAction={removeAction} />
);
const field = (label: RegExp) => screen.getByLabelText(label) as HTMLInputElement;
const row = (name: RegExp) => screen.getByRole("button", { name });
const submit = (name: string) => act(async () => fireEvent.click(screen.getByRole("button", { name })));

beforeEach(() => window.history.replaceState(null, "", "/customers/1"));
afterEach(() => vi.restoreAllMocks());

describe("RecurringInvoices", () => {
  it("shows an empty list with a blank template form", () => {
    render(page(async () => undefined, []));
    expect(screen.getByText("No recurring invoices for this customer yet.")).toBeTruthy();
    expect(field(/^Name/).value).toBe("");
    expect(selectInput("Currency").value).toBe("USD");
    expect(field(/Repeats every/).value).toBe("1");
    expect(field(/First due date/).value).toBe("");
    expect(screen.queryByRole("combobox", { name: "Status" })).toBeNull();
  });

  it("lists each recurring invoice with its status", () => {
    render(page(async () => undefined));
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      `Hosting Active${hosting.summary}`,
      `Support Paused${support.summary}`,
    ]);
  });
});

describe("RecurringInvoices editing", () => {
  it("edits the chosen one and shows the refreshed values after the save", async () => {
    const save = vi.fn<SaveSchedule>(async (_state, data) => ({ saved: true, values: { ...hosting.values, amount: String(data.get("amount")) } }));
    const { rerender } = render(page(save));
    await chooseMenuItem(row(/Hosting/), "Edit");
    expect(screen.getByRole("heading", { name: "Edit Hosting" })).toBeTruthy();
    expect(field(/Next due date/).value).toBe("2026-03-15");
    fireEvent.change(field(/Amount \(/), { target: { value: "50.00" } });
    await chooseOption("Status", "Paused");
    await submit("Save recurring invoice");
    const data = save.mock.calls[0][1];
    expect([data.get("scheduleId"), data.get("amount"), data.get("status")]).toEqual(["s1", "50.00", "paused"]);
    rerender(page(save, [{ ...hosting, paused: true, values: { ...hosting.values, amount: "50.00", status: "paused" } }, support]));
    expect(field(/Amount \(/).value).toBe("50.00");
    expect(selectInput("Status").value).toBe("paused");
    expect(screen.getByRole("status").textContent).toContain("saved");
  });

  it("shows the error of a plain schedule and keeps what was typed", async () => {
    render(page(async () => ({ error: "Bad amount", values: { ...hosting.values, amount: "abc" } })));
    await chooseMenuItem(row(/Hosting/), "Edit");
    await submit("Save recurring invoice");
    expect(screen.getByRole("alert").textContent).toBe("Bad amount");
    expect(field(/Amount \(/).value).toBe("abc");
    expect(field(/Amount \(/).getAttribute("aria-describedby")).toBe(screen.getByRole("alert").id);
  });

  it("asks before leaving a plain schedule with unsaved changes", async () => {
    render(page(async () => undefined));
    await chooseMenuItem(row(/Hosting/), "Edit");
    fireEvent.change(field(/Amount \(/), { target: { value: "1.00" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "New recurring invoice" })));
    expect((await findConfirmDialog()).textContent).toContain("Discard unsaved changes?");
    await escapeDialog();
  });

  it("asks before it removes one, and names what stays", async () => {
    const { rerender } = render(page(async () => undefined));
    await chooseMenuItem(row(/Support/), "Remove");
    expect((await findConfirmDialog()).textContent).toContain("It will not be charged again. Past charges stay.");
    await escapeDialog();
    expect(removeAction).not.toHaveBeenCalled();
    await chooseMenuItem(row(/Support/), "Remove");
    await pressInDialog("Remove");
    await waitFor(() => expect(removeAction.mock.calls[0][0]).toBe("s2"));
    rerender(page(async () => undefined, [hosting]));
    expect(screen.getByRole("status").textContent).toBe("“Support” removed.");
  });
});
