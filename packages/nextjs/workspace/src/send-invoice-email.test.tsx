import { fireEvent, render, screen } from "@testing-library/react";
import { escapeDialog, findConfirmDialog, pressInDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
import { chooseOption, selectInput } from "@invoice-builder/nextjs-app-shell/vitest-select";
import { SendInvoiceEmail } from "./send-invoice-email";

const ann = { id: "k1", name: "Ann", email: "ann@acme.test", role: "AP", recipient: "to" as const };
const bob = { id: "k2", name: "Bob", email: "bob@acme.test", role: "CFO", recipient: "cc" as const };

const invoice = { invoiceNumber: "INV-1", attachment: "invoice-INV-1.pdf", deliveryKey: "key-1" };

describe("SendInvoiceEmail", () => {
  it("starts each contact at its saved choice and posts the choices", async () => {
    const action = vi.fn(async (...args: [unknown, FormData]) => ({
      sent: { to: [String(args[1].get("recipient-k1")), String(args[1].get("deliveryKey"))], cc: ["bob@acme.test"] },
    }));
    render(<SendInvoiceEmail action={action} contacts={[ann, bob]} billingEmail="ap@acme.test" {...invoice} />);
    expect(selectInput(/Ann, AP/).value).toBe("to");
    expect(selectInput(/Bob, CFO/).value).toBe("cc");
    await chooseOption(/Bob, CFO/, "Not sent");
    fireEvent.click(screen.getByRole("button", { name: "Send invoice email" }));
    expect((await findConfirmDialog()).textContent).toContain("To: ann@acme.testCC: no oneInvoice: INV-1Attachment: invoice-INV-1.pdf");
    await pressInDialog("Cancel");
    expect(action).not.toHaveBeenCalled();
    expect(selectInput(/Bob, CFO/).value).toBe("none");
    fireEvent.click(screen.getByRole("button", { name: "Send invoice email" }));
    await pressInDialog("Send email");
    expect((await screen.findByRole("status")).textContent).toBe("Sent to to, key-1, CC bob@acme.test");
  });

  it("reports the recipients when nobody is in CC", async () => {
    const action = async () => ({ sent: { to: ["ann@acme.test"], cc: [] } });
    render(<SendInvoiceEmail action={action} contacts={[ann]} billingEmail="ap@acme.test" {...invoice} />);
    fireEvent.click(screen.getByRole("button", { name: "Send invoice email" }));
    await pressInDialog("Send email");
    expect((await screen.findByRole("status")).textContent).toBe("Sent to ann@acme.test");
  });

  it("shows why nothing was sent", async () => {
    const action = async () => ({ error: "Choose at least one To" });
    render(<SendInvoiceEmail action={action} contacts={[ann]} billingEmail="ap@acme.test" {...invoice} />);
    fireEvent.click(screen.getByRole("button", { name: "Send invoice email" }));
    await pressInDialog("Send email");
    expect((await screen.findByRole("alert")).textContent).toBe("Choose at least one To");
  });

  it("names the billing email when the customer has no contacts", async () => {
    render(<SendInvoiceEmail action={async () => undefined} contacts={[]} billingEmail="ap@acme.test" {...invoice} />);
    expect(screen.getByText(/goes to ap@acme.test/)).toBeTruthy();
    expect(screen.queryByRole("combobox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Send invoice email" }));
    expect((await findConfirmDialog()).textContent).toContain("To: ap@acme.testCC: no one");
    await escapeDialog();
  });

  it("warns before a new send while an earlier email is unconfirmed", async () => {
    render(<SendInvoiceEmail action={async () => undefined} contacts={[ann]} billingEmail="ap@acme.test" unconfirmed {...invoice} />);
    fireEvent.click(screen.getByRole("button", { name: "Send invoice email" }));
    expect((await findConfirmDialog()).textContent).toContain("could get it twice");
    await escapeDialog();
  });

  it("says so when no contact is chosen as To", async () => {
    render(<SendInvoiceEmail action={async () => undefined} contacts={[bob]} billingEmail="ap@acme.test" {...invoice} />);
    fireEvent.click(screen.getByRole("button", { name: "Send invoice email" }));
    expect((await findConfirmDialog()).textContent).toContain("To: no oneCC: bob@acme.test");
    await escapeDialog();
  });
});
