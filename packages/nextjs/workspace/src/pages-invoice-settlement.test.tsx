import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const pages = createTestPages("cross-border", undefined, undefined, undefined, undefined, undefined, true);
const plain = createTestPages("freelancers");
const edit = { params: Promise.resolve({ id: "abc" }) };
const blank = { searchParams: Promise.resolve({}) };
const show = async (page: Promise<unknown>) => render((await page) as ReactNode);

beforeEach(() => {
  mocks.getInvoice.mockResolvedValue({ customerId: "c1" });
  mocks.settlementValues.mockResolvedValue({ settlementCurrency: "SGD", exchangeRate: "1.5", rateDate: "2026-03-10" });
});

describe("invoice pages of an app that captures settlement", () => {
  it("gives a new invoice empty settlement fields", async () => {
    await show(pages.NewInvoicePage(blank));
    expect(screen.getByText(/settlement:$/)).toBeTruthy();
  });

  it("gives the edit page the owner's stored values", async () => {
    await show(pages.EditInvoicePage(edit));
    expect(mocks.settlementValues).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByText(/settlement:SGD$/)).toBeTruthy();
  });
});

describe("invoice pages of any other app", () => {
  it("send the editor no settlement at all", async () => {
    await show(plain.NewInvoicePage(blank));
    await show(plain.EditInvoicePage(edit));
    expect(screen.queryByText(/settlement/)).toBeNull();
    expect(mocks.settlementValues).not.toHaveBeenCalled();
  });
});
