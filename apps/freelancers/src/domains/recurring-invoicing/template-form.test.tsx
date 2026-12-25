import { act, fireEvent, render, screen } from "@testing-library/react";
import { findConfirmDialog, pressInDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
import { chooseMenuItem } from "@invoice-builder/nextjs-app-shell/vitest-menu";
import { chooseOption, selectInput } from "@invoice-builder/nextjs-app-shell/vitest-select";
import { RecurringInvoices } from "./recurring-list";
import type { SaveSchedule } from "./recurring-form";
import { EMPTY_SCHEDULE, EMPTY_TEMPLATE, type ScheduleItem, type TemplateText } from "./schedule-form";
import { templateFormValues } from "./template-form";

vi.mock("next/navigation", () => import("@invoice-builder/nextjs-app-shell/vitest-navigation"));

const blank: TemplateText = {
  ...EMPTY_TEMPLATE,
  fields: { ...EMPTY_TEMPLATE.fields, customerId: "c1", currency: "EUR", billingAddress: "2 Side Rd", paymentTerms: "14" },
};
const saved: ScheduleItem = {
  id: "s1",
  title: "Retainer",
  summary: "USD 20.00 · Every month",
  paused: false,
  values: { ...EMPTY_SCHEDULE, name: "Retainer", amount: "20.00", nextDue: "2026-03-15" },
  template: {
    fields: { ...blank.fields, currency: "USD", sellerName: "Kim" },
    lineItems: [{ description: "Hosting", quantity: "2", unitPrice: "10" }],
  },
};

const page = (saveAction: SaveSchedule, items: readonly ScheduleItem[] = []) => (
  <RecurringInvoices items={items} blank={blank} saveAction={saveAction} removeAction={async () => undefined} pauseAction={async () => ({})} />
);
const field = (label: RegExp) => screen.getByLabelText(label) as HTMLInputElement;
const submit = (name: string) => act(async () => fireEvent.click(screen.getByRole("button", { name })));
const type = (label: RegExp, value: string) => fireEvent.change(field(label), { target: { value } });

// Text queries: a role query computes every element's accessibility state, which costs far more.
const editRetainer = () => chooseMenuItem(screen.getByText("Retainer").closest("button")!, "Edit");
const startNew = () => act(async () => fireEvent.click(screen.getByText("New recurring invoice")));
/** Opens the saved series from the URL, for a test that is not about its menu. */
const selectSaved = () => window.history.replaceState(null, "", "/customers/1?schedule=s1");

beforeEach(() => window.history.replaceState(null, "", "/customers/1"));

describe("template form", () => {
  it("starts a new series from the customer's defaults, with no customer picker or amount", () => {
    render(page(async () => undefined));
    expect(selectInput("Currency").value).toBe("EUR");
    expect(field(/^Billing address/).value).toBe("2 Side Rd");
    expect(field(/Payment terms/).value).toBe("14");
    expect(screen.queryByRole("combobox", { name: "Customer" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add new customer" })).toBeNull();
    expect(screen.queryByLabelText(/^Amount \(/)).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Status" })).toBeNull();
    expect(field(/^Billing address/).id).toBe("recurring-new-billingAddress");
  });

  it("shows every error beside its field and keeps what was typed", async () => {
    const save = vi.fn<SaveSchedule>(async () => ({
      values: EMPTY_SCHEDULE,
      error: "Choose one of your customers",
      errors: { name: "Bad name", billingAddress: "Bad address", lineItems: "Add at least one line item" },
      lineItemErrors: { 0: { quantity: "Bad quantity" } },
    }));
    render(page(save));
    type(/^Name/, "Typed");
    type(/^Billing address/, "Typed address");
    type(/Repeats every/, "3");
    type(/First due date/, "2026-05-01");
    type(/Quantity 1/, "abc");
    await submit("Add recurring invoice");
    const data = save.mock.calls[0][1];
    expect([data.get("name"), data.has("status"), data.get("scheduleId")]).toEqual(["Typed", false, null]);
    expect(screen.getAllByRole("alert").map((alert) => alert.textContent)).toEqual([
      "Bad name",
      "Bad address",
      "Add at least one line item",
      "Bad quantity",
      "Choose one of your customers",
    ]);
    expect(field(/^Name/).getAttribute("aria-describedby")).toBe("recurring-new-name-error");
    expect([field(/^Name/).value, field(/^Billing address/).value, field(/Quantity 1/).value]).toEqual(["Typed", "Typed address", "abc"]);
    expect([field(/Repeats every/).value, field(/First due date/).value]).toEqual(["3", "2026-05-01"]);
  });

  it("posts a chosen currency and keeps it after a refusal", async () => {
    const save = vi.fn<SaveSchedule>(async () => ({ values: EMPTY_SCHEDULE, error: "Choose one of your customers" }));
    render(page(save));
    await chooseOption("Currency", "JPY");
    await submit("Add recurring invoice");
    expect(save.mock.calls[0][1].get("currency")).toBe("JPY");
    expect(selectInput("Currency").value).toBe("JPY");
  });

  it("goes back to the customer's defaults after a new series is saved", async () => {
    render(page(async () => ({ saved: true, values: EMPTY_SCHEDULE })));
    type(/^Name/, "Typed");
    await submit("Add recurring invoice");
    expect(field(/^Name/).value).toBe("");
    expect(screen.getByRole("status").textContent).toContain("saved");
  });
});

describe("template form for a saved series", () => {
  it("fills the form from the series chosen in its menu", async () => {
    render(page(async () => undefined, [saved]));
    await editRetainer();
    expect(field(/Description 1/).value).toBe("Hosting");
    expect(field(/Seller name/).value).toBe("Kim");
  });

  it("edits a saved series under its id and shows the refreshed values", async () => {
    const save = vi.fn<SaveSchedule>(async () => ({ saved: true, values: saved.values }));
    selectSaved();
    const { rerender } = render(page(save, [saved]));
    expect(screen.queryByRole("combobox", { name: "Status" })).toBeNull();
    type(/Quantity 1/, "3");
    await submit("Save recurring invoice");
    const data = save.mock.calls[0][1];
    expect([data.get("scheduleId"), data.has("status")]).toEqual(["s1", false]);
    expect(JSON.parse(String(data.get("lineItems")))).toEqual([{ description: "Hosting", quantity: "3", unitPrice: "10" }]);
    rerender(page(save, [{ ...saved, values: { ...saved.values, name: "Renamed" } }]));
    expect(field(/^Name/).value).toBe("Renamed");
  });

  it("asks before leaving a saved series that was changed", async () => {
    selectSaved();
    render(page(async () => undefined, [saved]));
    type(/Quantity 1/, "5");
    await startNew();
    expect((await findConfirmDialog()).textContent).toContain("Discard unsaved changes?");
    await pressInDialog("Discard");
    expect(screen.getByRole("heading", { name: "Add recurring invoice" })).toBeTruthy();
  });

  it("does not ask again after a change was discarded", async () => {
    selectSaved();
    render(page(async () => undefined, [saved]));
    type(/Quantity 1/, "5");
    await startNew();
    await pressInDialog("Discard");
    await editRetainer();
    await startNew();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("leaves an unchanged saved series without asking", async () => {
    render(page(async () => undefined, [saved]));
    await editRetainer();
    await startNew();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("compares unsaved changes against every field the form posts", () => {
    render(page(async () => undefined));
    const posted = new FormData(document.querySelector("form")!);
    const expected = templateFormValues(EMPTY_SCHEDULE, blank);
    expect([...posted.keys()].sort()).toEqual(Object.keys(expected).sort());
    expect(Object.fromEntries(posted)).toEqual(expected);
  });
});
