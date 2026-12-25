// @vitest-environment jsdom
import { LocaleProvider } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { findConfirmDialog, pressInDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StatementPanel } from "./panel";
import type { StatementPanelData } from "./service";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const statement = {
  id: "s1",
  status: "generated" as const,
  customerName: "Acme",
  balances: [{ currency: "USD", amount: 15000 }, { currency: "JPY", amount: 5 }],
  invoices: [{ id: "i1", createdAt: "2026-01-05", status: "overdue" as const, currency: "USD", amount: 15000 }],
  requestedAt: new Date("2026-03-01T10:00:00Z"),
  hasPdf: true,
};

function show(language: "en" | "my", data: StatementPanelData, sendAction = vi.fn()) {
  render(
    <LocaleProvider language={language} term="client">
      <StatementPanel data={data} downloadHref="/pdf" generateAction={vi.fn()} retryAction={vi.fn()} sendAction={sendAction} />
    </LocaleProvider>,
  );
}

describe("StatementPanel for an app that bills clients", () => {
  it("names the client in English", () => {
    show("en", { statement: null, recipient: null, lastSent: null });
    expect(screen.getByText(/the client's open invoices/)).toBeTruthy();
  });

  it("is shown in Burmese, with its date and totals", () => {
    show("my", { statement, recipient: null, lastSent: { at: new Date("2026-03-02T10:00:00Z"), to: "ap@acme.test" } });
    expect(screen.getByRole("heading", { name: "စာရင်းရှင်းတမ်း" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("2026");
    expect(screen.getByRole("status").textContent).toContain("မတ်");
    expect(screen.getByText(/ စုစုပေါင်း \$150\.00 နှင့် /)).toBeTruthy();
    expect(screen.getByRole("note").textContent).toContain("ကလိုင်းယင့်");
  });

  it("translates an action's error in the Toast", async () => {
    const send = vi.fn().mockResolvedValue({ error: "Customer not found" });
    show("my", { statement, recipient: "ap@acme.test", lastSent: null }, send);
    fireEvent.click(screen.getByRole("button", { name: "စာရင်းရှင်းတမ်း အီးမေးလ်ပို့ရန်" }));
    await findConfirmDialog();
    await pressInDialog("အီးမေးလ်ပို့ရန်");
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("ကလိုင်းယင့်ကို ရှာမတွေ့ပါ"));
  });

  it("still reports a failure that was stored without a reason", () => {
    show("en", { statement: { ...statement, status: "failed", failureStage: "generation" }, recipient: null, lastSent: null });
    expect(screen.getByRole("alert").textContent).toContain("Generating the statement failed.");
  });
});
