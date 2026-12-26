import { ActionToolbar } from "@invoice-builder/nextjs-app-shell";
import { fireEvent, screen } from "@testing-library/react";
import type { CustomerFormState } from "./actions";
import { ExportCustomers } from "./export-customers";
import { CustomerForm } from "./form";
import { ImportForm } from "./import-form";
import { ImportResult } from "./import-result";
import { MY, renderIn } from "./locale-test-support";
import type { ProviderView } from "./sync-service";
import type { RunDoc } from "./sync-store";
import { SyncPanel } from "./sync-view";
import { EMPTY_VALUES } from "./validation";

const query = { q: "", sort: "name", dir: "asc", archived: false } as const;
const actions = { connect: vi.fn(), disconnect: vi.fn(), saveMapping: vi.fn(), sync: vi.fn() };
const run: RunDoc = {
  ownerId: "u",
  provider: "xero",
  startedAt: new Date("2026-01-02T03:04:05Z"),
  finishedAt: new Date("2026-01-02T03:04:09Z"),
  status: "partial",
  counts: { created: 1, updated: 0, linked: 0, unchanged: 0, conflicts: 1, failed: 1 },
  conflicts: [{ externalId: "e", customerId: "c", customerName: "Acme", field: "city", local: "", provider: "Oslo" }],
  errors: [{ externalId: "x", name: "(unknown)", message: "The record did not have the expected shape." }],
  message: "Xero could not be synced. Try again.",
};
const view: ProviderView = {
  id: "xero",
  label: "Xero",
  fields: { n: "Name" },
  configured: true,
  connected: true,
  mapping: {},
  run,
};

describe("customer flows in Burmese for a client app", () => {
  it.each(["free", "custom"])("shows the %s plan's limit and the server's errors", async (plan) => {
    const action = async (): Promise<CustomerFormState> => ({
      values: EMPTY_VALUES,
      errors: { name: "အမည် ဖြည့်ရန် လိုအပ်ပါသည်" },
      limitReached: { plan, planLabel: "Gold", limit: 3 },
    });
    renderIn(<CustomerForm action={action} initial={EMPTY_VALUES} submitLabel="Go" />);
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(await screen.findByText("အမည် ဖြည့်ရန် လိုအပ်ပါသည်")).toBeTruthy();
    expect(screen.getByText(new RegExp(`${plan === "free" ? "အခမဲ့" : "Gold"} အစီအစဉ်`))).toBeTruthy();
  });

  it("renders the sync page with its outcome and last run", () => {
    renderIn(<SyncPanel locale={MY} providers={[view]} actions={actions} provider="xero" notice="synced" />);
    expect(screen.getByRole("status").textContent).toBe("Xero စင့်ခ်လုပ်ပြီးပါပြီ။ ရလဒ်ကို အောက်တွင် ကြည့်ပါ။");
    expect(screen.getByText("Xero ကို စင့်ခ်လုပ်၍ မရပါ။ ထပ်စမ်းကြည့်ပါ။")).toBeTruthy();
    expect(screen.getByText("(မသိရ)")).toBeTruthy();
    expect(screen.getByText("မှတ်တမ်း၏ ပုံစံသည် မျှော်လင့်ထားသည့်အတိုင်း မဟုတ်ပါ။")).toBeTruthy();
  });

  it("renders the upload step and the result, with the CSV report still in English", () => {
    renderIn(<ImportForm action={async () => undefined} status={async () => null} />);
    const reasons = ["A customer with billing email a@b.test already exists"];
    renderIn(<ImportResult created={2} skipped={[{ row: 2, name: "", billingEmail: "", status: "duplicate", reasons }]} />);
    expect(screen.getByRole("heading", { name: "ကလိုင်းယင့် 2 ဦး ထည့်သွင်းပြီးပါပြီ" })).toBeTruthy();
    expect(screen.getByText("ငွေတောင်းခံရန် အီးမေးလ် a@b.test ဖြင့် ကလိုင်းယင့် ရှိပြီးသားဖြစ်ပါသည်")).toBeTruthy();
    const link = screen.getByRole("link", { name: /အမှားအစီရင်ခံစာ/ });
    expect(decodeURIComponent(link.getAttribute("href")!)).toContain(`row,reason\r\n2,${reasons[0]}`);
  });

  it("reports a failed export", async () => {
    const start = async () => ({ ok: false, error: "The job could not be queued. Try again." }) as const;
    renderIn(
      <ActionToolbar label="x">
        <ExportCustomers start={start} status={async () => null} query={query} />
      </ActionToolbar>,
    );
    fireEvent.click(screen.getByRole("button", { name: "ကလိုင်းယင့် စာရင်းကို CSV ထုတ်မည်" }));
    expect(await screen.findByText("လုပ်ငန်းကို တန်းစီထဲ ထည့်၍ မရပါ။ ထပ်စမ်းကြည့်ပါ။")).toBeTruthy();
  });
});
