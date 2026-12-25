import { readScheduleForm, toScheduleInput, toScheduleItem } from "./schedule-form";

const values = { name: "Hosting", amount: "42.5", currency: "USD", intervalMonths: "2", nextDue: "2026-03-15" };

describe("readScheduleForm", () => {
  it("reads trimmed text, upper-cases the currency and treats missing or file fields as empty", () => {
    const data = new FormData();
    data.set("amount", " 10 ");
    data.set("currency", "eur");
    data.set("nextDue", new File(["x"], "x.txt"));
    expect(readScheduleForm(data)).toEqual({
      name: "",
      amount: "10",
      currency: "EUR",
      intervalMonths: "",
      nextDue: "",
    });
  });
});

describe("toScheduleInput", () => {
  it("turns major units with up to two decimals into minor units and a UTC date", () => {
    expect(toScheduleInput("c1", values)).toEqual({
      ok: true,
      input: {
        customerId: "c1",
        name: "Hosting",
        amountMinor: 4250,
        currency: "USD",
        intervalMonths: 2,
        nextDueAt: new Date("2026-03-15T00:00:00Z"),
      },
    });
    expect(toScheduleInput("c1", { ...values, amount: "7" })).toMatchObject({ input: { amountMinor: 700 } });
    expect(toScheduleInput("c1", { ...values, amount: "0.05" })).toMatchObject({ input: { amountMinor: 5 } });
  });

  it("refuses an amount or date it cannot read", () => {
    for (const amount of ["", "abc", "1.234", "-5", "1e3"]) {
      expect(toScheduleInput("c1", { ...values, amount })).toEqual({ ok: false, error: expect.stringMatching(/amount/) });
    }
    expect(toScheduleInput("c1", { ...values, nextDue: "" })).toEqual({ ok: false, error: expect.stringMatching(/due date/) });
  });
});

const NOW = new Date("2026-03-01T00:00:00Z");

describe("toScheduleItem", () => {
  const saved = {
    id: "s1",
    ownerId: "u1",
    customerId: "c1",
    amountMinor: 4250,
    currency: "USD",
    intervalMonths: 1,
    nextDueAt: new Date("2026-03-15T00:00:00Z"),
  };

  it("lists a schedule saved before names and pausing existed", () => {
    expect(toScheduleItem(saved, NOW, "en")).toEqual({
      id: "s1",
      title: "Recurring invoice",
      summary: "USD 42.50 · Every month · Next run Mar 15, 2026",
      paused: false,
      values: { name: "", amount: "42.50", currency: "USD", intervalMonths: "1", nextDue: "2026-03-15" },
    });
  });

  it.each([
    ["2026-03-14T23:59:00Z", "Next run Mar 15, 2026"],
    ["2026-03-15T23:59:00Z", "Due now"],
    ["2026-04-02T00:00:00Z", "Due now"],
  ])("states the next run as of %s", (now, text) => {
    expect(toScheduleItem(saved, new Date(now), "en").summary).toBe(`USD 42.50 · Every month · ${text}`);
  });

  it("says that no run is scheduled while paused", () => {
    const item = toScheduleItem({ ...saved, name: "Hosting", intervalMonths: 3, pausedAt: new Date() }, NOW, "en");
    expect(item).toMatchObject({ title: "Hosting", summary: "USD 42.50 · Every 3 months · No run scheduled while paused", paused: true });
  });
});

describe("toScheduleItem for a template", () => {
  it("shows the amount with the currency's decimals and gives the defaults back as form text", () => {
    const item = toScheduleItem({
      id: "s1",
      ownerId: "u1",
      customerId: "c1",
      amountMinor: 1100,
      currency: "JPY",
      intervalMonths: 1,
      nextDueAt: new Date("2026-03-15T00:00:00Z"),
      defaults: {
        sellerName: "",
        sellerBillingAddress: "",
        paymentTerms: 0,
        billingAddress: "A",
        taxRate: null,
        language: null,
        reminderSchedule: null,
        lineItems: [{ description: "Work", quantity: 1, unitPrice: 1100 }],
      },
    }, NOW, "en");
    expect(item.summary).toBe("JPY 1100 · Every month · Next run Mar 15, 2026");
    expect(item.template).toMatchObject({
      fields: { paymentTerms: "0", taxRate: "", language: "", reminderSchedule: "", currency: "JPY" },
      lineItems: [{ description: "Work", quantity: "1", unitPrice: "1100" }],
    });
  });
});
