import { translateStored } from "./stored";
import { defineMessages } from "./translate";

const KNOWN = defineMessages(
  { plain: "It failed (badly).", filled: "The file has more than {max} rows for {noun}." },
  { plain: "မအောင်မြင်ပါ", filled: "{noun} အတွက် {max} ကြောင်းထက် များသည်" },
);

describe("translateStored", () => {
  it("translates a known message, carrying its values over", () => {
    expect(translateStored(KNOWN, "my", "It failed (badly).")).toBe("မအောင်မြင်ပါ");
    expect(translateStored(KNOWN, "my", "The file has more than 1000 rows for payment.")).toBe(
      "payment အတွက် 1000 ကြောင်းထက် များသည်",
    );
  });

  it("shows English and unknown messages as stored", () => {
    expect(translateStored(KNOWN, "en", "It failed (badly).")).toBe("It failed (badly).");
    expect(translateStored(KNOWN, "my", "It failed badly.")).toBe("It failed badly.");
  });
});
