import { fireEvent, render, screen } from "@testing-library/react";
import { escapeDialog, findConfirmDialog, pressInDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
import { chooseOption, selectInput } from "@invoice-builder/nextjs-app-shell/vitest-select";
import { SendInvoiceEmail } from "./send-invoice-email";

const ann = { id: "k1", name: "Ann", email: "ann@acme.test", role: "AP", recipient: "to" as const };
const bob = { id: "k2", name: "Bob", email: "bob@acme.test", role: "CFO", recipient: "cc" as const };

describe("SendInvoiceEmail", () => {
  it("starts each contact at its saved choice and posts the choices", async () => {
    const action = vi.fn(async (...args: [unknown, FormData]) => ({
      sent: { to: [String(args[1].get("recipient-k1"))], cc: ["bob@acme.test"] },
    }));
    render(<SendInvoiceEmail action={action} contacts={[ann, bob]} billingEmail="ap@acme.test" />);
    expect(selectInput(/Ann, AP/).value).toBe("to");
    expect(selectInput(/Bob, CFO/).value).toBe("cc");
    await chooseOption(/Bob, CFO/, "Not sent");
    fireEvent.click(screen.getByRole("button", { name: "Send invoice email" }));
    expect((await findConfirmDialog()).textContent).toContain("The invoice is emailed to ann@acme.test.");
    await escapeDialog();
    expect(action).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Send invoice email" }));
    await pressInDialog("Send email");
    expect((await screen.findByRole("status")).textContent).toBe("Sent to to, CC bob@acme.test");
  });

  it("reports the recipients when nobody is in CC", async () => {
    const action = async () => ({ sent: { to: ["ann@acme.test"], cc: [] } });
    render(<SendInvoiceEmail action={action} contacts={[ann]} billingEmail="ap@acme.test" />);
    fireEvent.click(screen.getByRole("button", { name: "Send invoice email" }));
    await pressInDialog("Send email");
    expect((await screen.findByRole("status")).textContent).toBe("Sent to ann@acme.test");
  });

  it("shows why nothing was sent", async () => {
    const action = async () => ({ error: "Choose at least one To" });
    render(<SendInvoiceEmail action={action} contacts={[ann]} billingEmail="ap@acme.test" />);
    fireEvent.click(screen.getByRole("button", { name: "Send invoice email" }));
    await pressInDialog("Send email");
    expect((await screen.findByRole("alert")).textContent).toBe("Choose at least one To");
  });

  it("names the billing email when the customer has no contacts", async () => {
    render(<SendInvoiceEmail action={async () => undefined} contacts={[]} billingEmail="ap@acme.test" />);
    expect(screen.getByText(/goes to ap@acme.test/)).toBeTruthy();
    expect(screen.queryByRole("combobox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Send invoice email" }));
    expect((await findConfirmDialog()).textContent).toContain("The invoice is emailed to ap@acme.test.");
    await escapeDialog();
  });

  it("says so when no contact is chosen as To", async () => {
    render(<SendInvoiceEmail action={async () => undefined} contacts={[bob]} billingEmail="ap@acme.test" />);
    fireEvent.click(screen.getByRole("button", { name: "Send invoice email" }));
    expect((await findConfirmDialog()).textContent).toContain("emailed to no one, CC bob@acme.test.");
    await escapeDialog();
  });
});
