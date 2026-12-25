import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

vi.mock("./send-invoice-email", () => ({
  SendInvoiceEmail: ({ deliveryKey, unconfirmed }: { deliveryKey: string; unconfirmed: boolean }) => (
    <p data-testid="send">
      {deliveryKey} {String(unconfirmed)}
    </p>
  ),
}));
vi.mock("./invoice-deliveries", () => ({
  InvoiceDeliveries: ({ deliveries, retry }: { deliveries: unknown[]; retry: unknown }) => (
    <p data-testid="deliveries">
      {deliveries.length} {String(retry)}
    </p>
  ),
}));

const pages = createTestPages("freelancers");
const invoice = { id: "i1", draft: false, status: "issued", number: "INV-1", customerId: "c1", currency: "USD", lineItems: [], totals: { subtotal: 0, tax: 0, total: 0 }, createdAt: new Date(0), paymentTerms: 30, billingAddress: "x", taxRate: null };
const show = async () => render((await pages.InvoiceDetailPage({ params: Promise.resolve({ id: "i1" }) })) as ReactNode);
const keyOf = () => screen.getByTestId("send").textContent!.split(" ");

describe("workspace invoice detail page deliveries", () => {
  beforeEach(() => {
    mocks.getInvoiceDetail.mockResolvedValue(invoice);
    mocks.invoicePdfView.mockResolvedValue({ status: "ready" });
  });

  it("lists the signed-in user's deliveries with retry", async () => {
    mocks.listDeliveries.mockResolvedValue([{ status: "sent" }]);
    await show();
    expect(mocks.listDeliveries).toHaveBeenCalledWith("u1", "i1");
    expect(screen.getByTestId("deliveries").textContent).toBe("1 resend:i1");
    expect(keyOf()[1]).toBe("false");
  });

  it("does not warn about the invoice email for an unconfirmed reminder", async () => {
    mocks.listDeliveries.mockResolvedValue([{ kind: "reminder", status: "unconfirmed" }]);
    await show();
    expect(keyOf()[1]).toBe("false");
  });

  it("gives each render a new delivery key and flags an unconfirmed delivery", async () => {
    mocks.listDeliveries.mockResolvedValue([{ kind: "invoice", status: "unconfirmed" }]);
    const first = await show();
    const [key, unconfirmed] = keyOf();
    first.unmount();
    await show();
    expect(unconfirmed).toBe("true");
    expect(keyOf()[0]).not.toBe(key);
  });
});
