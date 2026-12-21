import { render, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const params = { params: Promise.resolve({ id: "ABC" }) };
const bound = (prefix: string) => ({ bind: (_this: null, id: string) => `${prefix}:${id}` });
const autopay = {
  beginSetup: bound("setup"),
  enableAutopay: bound("enable"),
  resumeAutopay: bound("resume"),
  disableAutopay: bound("disable"),
} as never;

beforeEach(() => {
  mocks.getDetail.mockResolvedValue({
    values: { name: "Acme" },
    archived: false,
    taxIdCheck: { status: "not_checked", checkedAt: null },
  });
  mocks.getNotesAndTags.mockResolvedValue({
    notes: [{ id: "n1", text: "Pays late", createdAt: new Date("2026-01-01"), updatedAt: new Date("2026-01-01") }],
    tags: ["vip"],
  });
  mocks.listSummaries.mockResolvedValue([{ tags: ["vip", "retainer"] }]);
  mocks.paymentInsights.mockResolvedValue({ enough: false, paidCount: 0, latePayer: false });
  mocks.autopayStatus.mockResolvedValue({ hasMethod: true, enabled: true, notices: [] });
});

const section = (name: string) => document.querySelector(`[data-section=${name}]`) as HTMLElement;

describe("workspace edit customer page sections", () => {
  it("passes the customer's notes and tags, scoped to the signed-in user", async () => {
    const pages = createTestPages("small-business");
    render((await pages.EditCustomerPage(params)) as ReactNode);
    expect(mocks.getNotesAndTags).toHaveBeenCalledWith("u1", "ABC");
    expect(within(section("notes")).getAllByText("Pays late").length).toBeGreaterThan(0);
    expect(within(section("tags")).getAllByText("vip").length).toBeGreaterThan(0);
  });

  it("puts payment insights and autopay in the payment section, with the app's own actions", async () => {
    const pages = createTestPages("freelancers", autopay);
    render((await pages.EditCustomerPage(params)) as ReactNode);
    expect(mocks.paymentInsights).toHaveBeenCalledWith("u1", "abc");
    expect(mocks.autopayStatus).toHaveBeenCalledWith("u1", "abc");
    expect(within(section("payment")).getByText("0 of 3 paid invoices needed")).toBeTruthy();
    expect(within(section("payment")).getByText("autopay true setup:abc enable:abc resume:abc disable:abc")).toBeTruthy();
  });

  it("shows no autopay for an app that has not opted in", async () => {
    const pages = createTestPages("small-business");
    render((await pages.EditCustomerPage(params)) as ReactNode);
    expect(mocks.autopayStatus).not.toHaveBeenCalled();
    expect(within(section("payment")).queryByText(/autopay/)).toBeNull();
  });

  it("responds 404 when the customer has no notes and tags record", async () => {
    mocks.getNotesAndTags.mockResolvedValue(null);
    const pages = createTestPages("small-business");
    await expect(pages.EditCustomerPage(params)).rejects.toThrow("NOT_FOUND");
  });
});
