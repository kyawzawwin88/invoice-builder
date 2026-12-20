import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const pages = createTestPages("freelancers");
const acme = { name: "Acme", defaultCurrency: "USD", defaultPaymentTerms: "30" };

describe("workspace customer detail panels", () => {
  it("shows the customer's statement panel, scoped to the signed-in user, with its bound actions", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([]);
    mocks.statementPanel.mockResolvedValue({ statement: { status: "generated" }, recipient: "ap@acme.test" });
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(mocks.statementPanel).toHaveBeenCalledWith("u1", "abc");
    expect(
      screen.getByText("statement generated to ap@acme.test generate:ABC retry:ABC email:ABC /customers/ABC/statement/pdf"),
    ).toBeTruthy();
  });

  it("shows the client portal panel with the customer's own links and bound actions", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false });
    mocks.listForCustomer.mockResolvedValue([]);
    mocks.portalLinks.mockResolvedValue([{ id: "l1" }, { id: "l2" }]);
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(mocks.portalLinks).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByText("portal links 2 portal-send:abc portal-revoke:abc")).toBeTruthy();
  });

  it("shows the client portal panel without links when the portal does not know the customer", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false });
    mocks.listForCustomer.mockResolvedValue([]);
    mocks.portalLinks.mockResolvedValue(null);
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByText(/^portal links 0 /)).toBeTruthy();
  });

  it("lists the customer's contacts and flags a refused contact removal", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([]);
    mocks.getContacts.mockResolvedValue({
      name: "Acme",
      billingEmail: "ap@acme.test",
      contacts: [{ id: "c1", name: "Ann", email: "ann@acme.test", role: "AP", recipient: "to" }],
    });
    render(
      (await pages.CustomerDetailPage({
        params: Promise.resolve({ id: "abc" }),
        searchParams: Promise.resolve({ contacts: "refused" }),
      })) as ReactNode,
    );
    expect(mocks.getContacts).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByText(/AP · ann@acme.test · To/)).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toMatch(/at least one contact as To/);
  });
});
