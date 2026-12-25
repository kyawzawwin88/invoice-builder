import { LocaleProvider } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { RecurringInvoiceForm } from "./recurring-form";
import { RecurringInvoices } from "./recurring-list";
import { EMPTY_SCHEDULE, EMPTY_TEMPLATE, toScheduleItem } from "./schedule-form";

vi.mock("next/navigation", () => ({
  usePathname: () => "/customers/c1",
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const schedule = {
  id: "s1",
  ownerId: "u1",
  customerId: "c1",
  name: "",
  amountMinor: 4200,
  currency: "USD",
  intervalMonths: 3,
  nextDueAt: new Date("2030-03-04T00:00:00Z"),
  pausedAt: null,
};
const now = new Date("2030-01-01T00:00:00Z");

describe("a schedule row in Burmese", () => {
  it("words the title, frequency and next run", () => {
    const item = toScheduleItem(schedule, now, "my");
    expect(item.title).toBe("ထပ်ခါတလဲလဲ ငွေတောင်းခံလွှာ");
    expect(item.summary).toContain("3 လတစ်ကြိမ်");
    expect(item.summary).toContain("မတ်");
  });

  it("words monthly, paused and due schedules", () => {
    const paused = toScheduleItem({ ...schedule, intervalMonths: 1, pausedAt: now }, now, "my");
    expect(paused.summary).toContain("လစဉ်");
    expect(paused.summary).toContain("ခေတ္တရပ်ထားစဉ်");
    expect(toScheduleItem({ ...schedule, nextDueAt: now }, now, "my").summary).toContain("ကျရောက်ပြီ");
  });
});

describe("recurring invoices in Burmese, naming the client", () => {
  const inBurmese = (node: React.ReactNode) =>
    render(
      <LocaleProvider language="my" term="client">
        {node}
      </LocaleProvider>,
    );

  it("shows the list and its pause failure", async () => {
    const pause = vi.fn(async () => ({ error: "This recurring invoice no longer exists" }));
    inBurmese(
      <RecurringInvoices items={[toScheduleItem(schedule, now, "my")]} blank={EMPTY_TEMPLATE} saveAction={vi.fn()} removeAction={vi.fn()} pauseAction={pause} />,
    );
    expect(screen.getByRole("heading", { name: "ထပ်ခါတလဲလဲ ငွေတောင်းခံလွှာများ" })).toBeTruthy();
    expect(screen.getByText(/ဤကလိုင်းယင့်အတွက် အလိုအလျောက်ပေးချေမှု/)).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByText("ထပ်ခါတလဲလဲ ငွေတောင်းခံလွှာ", { selector: "strong" }).closest("button")!));
    await act(async () => fireEvent.click(await screen.findByRole("menuitem", { name: "ခေတ္တရပ်ရန်" })));
    expect(await screen.findByText(/ဤထပ်ခါတလဲလဲ ငွေတောင်းခံလွှာ မရှိတော့ပါ/)).toBeTruthy();
  });

  it("translates a refused save of a typed amount", async () => {
    const action = vi.fn(async () => ({ error: "Choose the due date", values: EMPTY_SCHEDULE }));
    inBurmese(<RecurringInvoiceForm action={action} item={toScheduleItem(schedule, now, "my")} />);
    fireEvent.click(screen.getByRole("button", { name: "ထပ်ခါတလဲလဲ ငွေတောင်းခံလွှာ သိမ်းရန်" }));
    expect((await screen.findByRole("alert")).textContent).toBe("ပေးချေရမည့်ရက်ကို ရွေးပါ");
  });
});
