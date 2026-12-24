import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const pages = createTestPages("recruitment", undefined, undefined, undefined, { title: "Work" } as never);

beforeEach(() => {
  mocks.list.mockResolvedValue([{ id: "c1", name: "Acme" }]);
  mocks.listSelectable.mockResolvedValue(new Map([["c1", []]]));
});

describe("invoice pages of an app with a record selection", () => {
  it("gives the new invoice the options of the listed customers", async () => {
    render((await pages.NewInvoicePage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(mocks.listSelectable).toHaveBeenCalledWith("u1", ["c1"]);
    expect(screen.getByText(/selection:Work::c1$/)).toBeTruthy();
  });

  it("gives the draft its stored ids", async () => {
    mocks.getInvoice.mockResolvedValue({ customerId: "c1" });
    mocks.selectedRecordIds.mockResolvedValue(["r1"]);
    render((await pages.EditInvoicePage({ params: Promise.resolve({ id: "abc" }) })) as ReactNode);
    expect(mocks.selectedRecordIds).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByText(/selection:Work:r1:c1$/)).toBeTruthy();
  });
});
