import { readScheduleForm, toScheduleInput } from "./schedule-form";

const values = { amount: "42.5", currency: "USD", intervalMonths: "2", firstDue: "2026-03-15" };

describe("readScheduleForm", () => {
  it("reads trimmed text, upper-cases the currency and treats missing or file fields as empty", () => {
    const data = new FormData();
    data.set("amount", " 10 ");
    data.set("currency", "eur");
    data.set("firstDue", new File(["x"], "x.txt"));
    expect(readScheduleForm(data)).toEqual({ amount: "10", currency: "EUR", intervalMonths: "", firstDue: "" });
  });
});

describe("toScheduleInput", () => {
  it("turns major units with up to two decimals into minor units and a UTC date", () => {
    expect(toScheduleInput("c1", values)).toEqual({
      ok: true,
      input: {
        customerId: "c1",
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
    expect(toScheduleInput("c1", { ...values, firstDue: "" })).toEqual({ ok: false, error: expect.stringMatching(/due date/) });
  });
});
