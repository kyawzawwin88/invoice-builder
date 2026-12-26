import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const params = { params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) };

beforeEach(() => {
  mocks.getDetail.mockResolvedValue({ values: { name: "Acme", defaultCurrency: "USD", defaultPaymentTerms: "30" }, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
  mocks.listForCustomer.mockResolvedValue([]);
  mocks.autopayStatus.mockResolvedValue({ hasMethod: true, enabled: true, notices: [] });
});

describe("customer page autopay", () => {
  it("shows the autopay section with the app's own actions bound to the customer", async () => {
    const pages = createTestPages("freelancers", {
      beginSetup: { bind: (_this: null, id: string) => `setup:${id}` },
      enableAutopay: { bind: (_this: null, id: string) => `enable:${id}` },
      resumeAutopay: { bind: (_this: null, id: string) => `resume:${id}` },
      disableAutopay: { bind: (_this: null, id: string) => `disable:${id}` },
    } as never);
    render((await pages.CustomerDetailPage(params)) as ReactNode);
    expect(mocks.autopayStatus).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByText("autopay true setup:abc enable:abc resume:abc disable:abc")).toBeTruthy();
  });

  it("shows nothing for an app that has not opted in", async () => {
    const pages = createTestPages("small-business");
    render((await pages.CustomerDetailPage(params)) as ReactNode);
    expect(mocks.autopayStatus).not.toHaveBeenCalled();
    expect(screen.queryByText(/autopay/)).toBeNull();
  });
});
