import { describe, expect, it } from "vitest";
import { MIN_PAID_INVOICES, paymentInsightsOf, type PaidSample } from "./payment-insights";

const day = (n: number, hours = 0) => new Date(Date.UTC(2026, 0, 1 + n, hours));
const NOW = day(100);

/** Issued on day 0, due on `due`, paid on `paid`. */
const paid = (due: number, paidOn: number): PaidSample => ({
  issuedAt: day(0),
  dueDate: day(due),
  paidAt: day(paidOn),
});

describe("paymentInsightsOf", () => {
  it("averages whole days to pay and the on-time rate", () => {
    const result = paymentInsightsOf([paid(15, 10), paid(25, 20), paid(25, 30)], [], NOW);
    expect(result).toEqual({
      enough: true,
      paidCount: 3,
      averageDaysToPay: 20,
      onTimeRate: 2 / 3,
      lateCount: 1,
      lastPaidAt: day(30),
      latePayer: false,
    });
  });

  it("counts a payment on the due date, at any hour, as on time", () => {
    const sample = { issuedAt: day(0, 23), dueDate: day(10), paidAt: day(10, 23) };
    const result = paymentInsightsOf([sample, sample, sample], [], NOW);
    expect(result).toMatchObject({ onTimeRate: 1, averageDaysToPay: 10 });
  });

  it("is not enough data below the minimum paid invoices", () => {
    expect(MIN_PAID_INVOICES).toBe(3);
    expect(paymentInsightsOf([paid(1, 50), paid(1, 50)], [], NOW)).toEqual({
      enough: false,
      paidCount: 2,
      latePayer: false,
    });
  });

  it("flags a late payer below 50% on time", () => {
    const result = paymentInsightsOf([paid(5, 9), paid(5, 9), paid(5, 9), paid(5, 4)], [], NOW);
    expect(result).toMatchObject({ enough: true, onTimeRate: 0.25, latePayer: true });
  });

  it("does not flag exactly 50% on time", () => {
    const result = paymentInsightsOf([paid(5, 9), paid(5, 9), paid(5, 4), paid(5, 4)], [], NOW);
    expect(result).toMatchObject({ onTimeRate: 0.5, latePayer: false });
  });

  it("flags an open invoice more than 30 days past due, even without enough data", () => {
    expect(paymentInsightsOf([], [{ dueDate: day(100 - 31) }], NOW)).toEqual({
      enough: false,
      paidCount: 0,
      latePayer: true,
    });
  });

  it("flags severely overdue even when the paid history is good", () => {
    const good = [paid(15, 10), paid(15, 10), paid(15, 10)];
    expect(paymentInsightsOf(good, [{ dueDate: day(100 - 31) }], NOW)).toMatchObject({
      enough: true,
      onTimeRate: 1,
      latePayer: true,
    });
  });

  it("does not flag an open invoice exactly 30 days past due", () => {
    expect(paymentInsightsOf([], [{ dueDate: day(100 - 30) }], NOW).latePayer).toBe(false);
  });
});
