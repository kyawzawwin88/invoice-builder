import { isReversed, isReversible, parsePaymentKey, paymentKeyOf } from "./reversal-rules";

const payment = { amount: 4000, date: new Date("2026-03-10T00:00:00Z"), reference: 'TX\n"1"' };
const reversal = { ...payment, amount: -4000, reason: "x", at: new Date("2026-03-20T00:00:00Z") };

describe("reversal rules", () => {
  it("offers reversing only a payment without a reversal", () => {
    expect(isReversed([payment], payment)).toBe(false);
    expect(isReversible([payment], payment)).toBe(true);
    expect(isReversible([payment, reversal], payment)).toBe(false);
    expect(isReversible([payment, reversal], reversal)).toBe(false);
    expect(isReversible([reversal], reversal)).toBe(false);
  });

  it("reads back the key it writes, with any reference", () => {
    expect(parsePaymentKey(paymentKeyOf(payment))).toEqual(payment);
  });

  it.each([
    "",
    "nope",
    "null",
    '{"amount":1}',
    "[1,2]",
    '["1","2026-03-10","a"]',
    '[0,"2026-03-10","a"]',
    '[1.5,"2026-03-10","a"]',
    '[1,5,"a"]',
    '[1,"2026-03-10",{"$ne":null}]',
    '[1,"not a day","a"]',
  ])("refuses the key %s", (key) => {
    expect(parsePaymentKey(key)).toBeNull();
  });
});
