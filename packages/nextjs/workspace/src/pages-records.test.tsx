import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const sections = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@invoice-builder/nextjs-customer-records", () => ({ createRecordsSections: sections.create }));

const params = { params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) };
const kinds = [{ kind: "placement", title: "Placements", noun: "placement", fields: [] }];

beforeEach(() => {
  sections.create.mockReturnValue((id: string) => <p>records of {id}</p>);
  mocks.getDetail.mockResolvedValue({ values: { name: "Acme", defaultCurrency: "USD", defaultPaymentTerms: "30" }, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
  mocks.listForCustomer.mockResolvedValue([]);
});

describe("customer page records", () => {
  it("shows the records of the app's kinds with the app's own actions", async () => {
    const pages = createTestPages("recruitment", undefined, { kinds, saveRecord: "save", removeRecord: "remove" } as never);
    render((await pages.CustomerDetailPage(params)) as ReactNode);
    expect(mocks.customerRecords).toHaveBeenCalledWith(kinds, "customer");
    expect(sections.create).toHaveBeenCalledWith(kinds, "record-service-getter", { saveAction: "save", removeAction: "remove" }, "customer");
    expect(screen.getByText("records of abc")).toBeTruthy();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Details",
      "Contacts",
      "Records",
      "Invoices",
      "Recurring Invoice",
      "Notes",
      "Tags",
      "Payment behaviour",
      "Portal",
    ]);
  });

  it("shows nothing for an app that tracks no records", async () => {
    const pages = createTestPages("small-business");
    render((await pages.CustomerDetailPage(params)) as ReactNode);
    expect(sections.create).not.toHaveBeenCalled();
    expect(screen.queryByText(/records of/)).toBeNull();
  });
});
