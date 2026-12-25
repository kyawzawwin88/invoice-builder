import { act, fireEvent, screen } from "@testing-library/react";
import { InvoiceEditor } from "./editor";
import { englishLeft, renderIn } from "./i18n-test-support";
import { conversionMessage } from "./line-conversion";
import { EMPTY_SETTLEMENT } from "./settlement";
import { EMPTY_VALUES, type InvoiceFormState } from "./validation";

const convert = { buttonLabel: "ပြောင်း", nothingSelectedText: "n", addedText: "a", presentText: "p", failedText: "f", removedText: "ဖယ်" };
const selection = {
  title: "၁",
  noCustomerText: "၂",
  emptyText: "၃",
  staleText: "၄",
  invalidText: "၅",
  unavailableText: "၆",
  options: {},
  initial: [],
  convert,
};

const show = (language: "en" | "my", state?: InvoiceFormState) =>
  renderIn(
    language,
    <InvoiceEditor
      action={async () => state}
      initial={EMPTY_VALUES}
      initialLineItems={[{ description: "၇", quantity: "1", unitPrice: "1" }]}
      initialIssues={{
        errors: { sellerName: "Seller name is required", customerId: "Choose a customer" },
        lineItemErrors: { 0: { description: "Description is required" } },
      }}
      customers={[{ ...EMPTY_VALUES, id: "c1", name: "၈", archived: true }]}
      settlement={{ ...EMPTY_SETTLEMENT }}
      selection={selection}
      submitLabel="၉"
      renderAddCustomer={() => null}
    />,
  );

const submit = () => act(async () => void fireEvent.submit(document.querySelector("form")!));
/** Currency codes, symbols and the number format hint. */
const data = ["$", "0.00", ...["AUD", "CAD", "CHF", "CNY", "DKK", "GBP", "HKD", "IDR", "INR", "JPY", "MMK", "MYR", "NOK", "NZD", "PHP", "SEK", "THB"]];

describe("InvoiceEditor in another locale", () => {
  it("shows fields, lines and errors in Burmese", () => {
    show("my");
    expect(englishLeft(data)).toEqual([]);
    expect(screen.getByText("ရောင်းသူအမည် ဖြည့်ရန် လိုအပ်သည်")).toBeTruthy();
    expect(screen.getByText("ဖော်ပြချက် ဖြည့်ရန် လိုအပ်သည်")).toBeTruthy();
  });

  it("shows a saved and a locked result, and the errors of a save, in Burmese", async () => {
    show("my", { values: EMPTY_VALUES, saved: true, lockedHref: "/x", issues: { errors: { lineItems: "Add at least one line item" }, lineItemErrors: {} }, errors: { settlementCurrency: "Choose a settlement currency", exchangeRate: "Enter the rate date" } });
    await submit();
    expect(englishLeft(data)).toEqual([]);
  });

  it("asks before removing a line, in Burmese", async () => {
    show("my");
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: "စာကြောင်း 1 ကို ဖယ်ရှားရန်" })));
    expect(englishLeft(data)).toEqual([]);
  });

  it("says client", () => {
    show("en");
    expect(screen.getByRole("button", { name: "Add new client" })).toBeTruthy();
    expect(screen.getByText("Choose a client")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Client" })).toBeTruthy();
  });
});

describe("conversionMessage in Burmese", () => {
  it("ends each sentence the Burmese way", () => {
    const failed = [{ label: "W", problem: "x" }];
    expect(conversionMessage(convert, { rows: [], added: 1, present: 1, failed }, "my")).toBe("a - 1။ p - 1။ f - W (x)။");
  });
});
