import { LocaleProvider } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { findConfirmDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import { InvoiceDeliveries } from "./invoice-deliveries";
import { SendInvoiceEmail } from "./send-invoice-email";

const inBurmese = (node: ReactNode) =>
  render(
    <LocaleProvider language="my" term="client">
      {node}
    </LocaleProvider>,
  );

const delivery: ComponentProps<typeof InvoiceDeliveries>["deliveries"][number] = {
  id: "d1",
  kind: "reminder",
  status: "unconfirmed",
  to: ["a@acme.test"],
  cc: ["b@acme.test"],
  retry: "expired",
  attempts: [{ startedAt: new Date("2026-03-02T10:00:00Z"), outcome: "unconfirmed", message: "The email could not be sent" }],
};

describe("invoice email views in Burmese", () => {
  it("shows stored delivery outcomes, dates and failures in Burmese", () => {
    inBurmese(<InvoiceDeliveries deliveries={[delivery]} retry={async () => undefined} />);
    expect(screen.getByRole("heading", { name: "အီးမေးလ် ပို့ဆောင်မှုများ" })).toBeTruthy();
    const row = screen.getAllByRole("row")[1].textContent;
    expect(row).toContain("၊ မိတ္တူ b@acme.test");
    expect(row).toContain("မတ်");
    expect(row).toContain("အီးမေးလ် ပို့၍ မရပါ");
    expect(row).toContain("ကလိုင်းယင့်");
  });

  it("confirms a send in Burmese, naming the client", async () => {
    inBurmese(
      <SendInvoiceEmail action={vi.fn()} contacts={[]} billingEmail="ap@acme.test" invoiceNumber="INV-1" attachment="a.pdf" deliveryKey="k" unconfirmed />,
    );
    expect(screen.getByText(/ဤကလိုင်းယင့်တွင် ဆက်သွယ်ရန်ပုဂ္ဂိုလ် မရှိ/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "ငွေတောင်းခံလွှာ အီးမေးလ်ပို့ရန်" }));
    const dialog = (await findConfirmDialog()).textContent;
    expect(dialog).toContain("မိတ္တူ - မည်သူမျှ မရှိ");
    expect(dialog).toContain("ကလိုင်းယင့်ထံ နှစ်ကြိမ်");
  });
});
