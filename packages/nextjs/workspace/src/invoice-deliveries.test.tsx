import { fireEvent, render, screen } from "@testing-library/react";
import { findConfirmDialog, pressInDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
import type { DeliveryView } from "@invoice-builder/nextjs-invoice";
import type { ComponentProps } from "react";
import type { SendInvoiceEmailState } from "./actions";
import { InvoiceDeliveries } from "./invoice-deliveries";

const at = (hour: number) => new Date(`2026-03-04T${hour}:00:00Z`);
const delivery = (fields: Partial<DeliveryView>): DeliveryView => ({
  id: "d1",
  kind: "invoice",
  to: ["ann@acme.test"],
  cc: [],
  status: "sent",
  retry: "none",
  attempts: [{ startedAt: at(10), outcome: "sent" }],
  ...fields,
});
const failed = delivery({
  status: "failed",
  retry: "offered",
  cc: ["bob@acme.test"],
  attempts: [{ startedAt: at(11), outcome: "failed", message: "Rejected" }],
});

describe("InvoiceDeliveries", () => {
  it("shows nothing before the first email", () => {
    const { container } = render(<InvoiceDeliveries deliveries={[]} retry={async () => undefined} />);
    expect(container.textContent).toBe("");
  });

  it("shows each delivery's recipients, times and outcome, with no retry on a sent one", () => {
    render(<InvoiceDeliveries deliveries={[delivery({})]} retry={async () => undefined} />);
    expect(screen.getByRole("rowheader").textContent).toBe("ann@acme.test");
    expect(screen.getByRole("listitem").textContent).toMatch(/Mar 4, 2026.*10:00.*UTC: Sent$/);
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it("tells a reminder apart from an invoice email and offers no retry on it", () => {
    const reminder = delivery({ id: "d2", kind: "reminder", status: "failed", attempts: [{ startedAt: at(12), outcome: "failed" }] });
    render(<InvoiceDeliveries deliveries={[delivery({}), reminder]} retry={async () => undefined} />);
    expect(screen.getAllByRole("row").slice(1).map((row) => row.querySelector('[data-label="Email"]')?.textContent)).toEqual([
      "Invoice",
      "Payment reminder",
    ]);
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it.each([
    ["offered", "The email may or may not have been sent."],
    ["expired", "Check with the customer before sending again."],
  ] as const)("says what an unconfirmed delivery means when retry is %s", (retry, text) => {
    render(<InvoiceDeliveries deliveries={[delivery({ status: "unconfirmed", retry })]} retry={async () => undefined} />);
    expect(screen.getByText(text)).toBeTruthy();
    expect(Boolean(screen.queryByRole("button", { name: "Retry" }))).toBe(retry === "offered");
  });

  it.each([
    [{ error: "Still rejected" }, "alert", "Still rejected"],
    [{ sent: { to: ["ann@acme.test"], cc: [] } }, "status", "Email sent."],
  ] as const)("retries a delivery after confirming and reports %j", async (result, role, text) => {
    const retry = vi.fn<ComponentProps<typeof InvoiceDeliveries>["retry"]>(async () => result as SendInvoiceEmailState);
    render(<InvoiceDeliveries deliveries={[failed]} retry={retry} />);
    expect(screen.getByRole("listitem").textContent).toContain("Failed. Rejected");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect((await findConfirmDialog()).textContent).toContain("To: ann@acme.test, CC bob@acme.test");
    expect(retry).not.toHaveBeenCalled();
    await pressInDialog("Retry email");
    expect((await screen.findByRole(role)).textContent).toBe(text);
    expect(retry.mock.calls[0][1].get("deliveryId")).toBe("d1");
  });
});
