import { screen } from "@testing-library/react";
import { ContactForm } from "./contact-form";
import { ContactsSection } from "./contacts-view";
import { emptyContactValues } from "./contacts";
import { CustomerDetail } from "./detail-view";
import { CustomerForm } from "./form";
import { CustomerList } from "./list-view";
import type { CustomerRow } from "./list";
import { MY, renderIn } from "./locale-test-support";
import { NotesSection } from "./notes-view";
import { TagsSection } from "./tags-view";
import { EMPTY_VALUES } from "./validation";

vi.mock("next/navigation", () => import("@invoice-builder/nextjs-app-shell/vitest-navigation"));

const noop = async () => undefined;
const at = new Date("2026-03-01T00:00:00Z");
const row: CustomerRow = {
  id: "a1",
  name: "Alpha Co",
  billingEmail: "",
  currency: "SGD",
  outstanding: [],
  lastInvoiceAt: at,
  latePayer: true,
  archived: true,
};
const query = { q: "zz", sort: "name", dir: "asc", archived: true, tag: "vip", late: true } as const;

describe("customer views in Burmese for a client app", () => {
  it("renders the list with its filters and a Burmese date with Latin digits", () => {
    renderIn(<CustomerList locale={MY} rows={[row]} total={2} archivedCount={1} lateCount={1} query={query} />);
    expect(screen.getByRole("region", { name: "ကလိုင်းယင့်များ" })).toBeTruthy();
    expect(screen.getByRole("searchbox", { name: "ကလိုင်းယင့် ရှာရန်" })).toBeTruthy();
    expect(screen.getByText("ငွေပေးချေ နောက်ကျသူ")).toBeTruthy();
    expect(screen.getByRole("cell", { name: /2026/ }).textContent).not.toMatch(/[၀-၉]|Mar/);
  });

  it("says Client, not Customer, in English", () => {
    renderIn(<CustomerList locale={{ language: "en", term: "client" }} rows={[]} total={2} archivedCount={0} query={query} />, "en");
    expect(screen.getByRole("heading", { name: "No clients match your search" })).toBeTruthy();
    expect(screen.getByText(/Nothing matches “zz” with the tag “vip” among late payers\./)).toBeTruthy();
  });

  it("renders the empty list, the form and the detail page", () => {
    renderIn(<CustomerList locale={MY} rows={[]} total={0} archivedCount={0} query={query} />);
    renderIn(<CustomerForm action={noop} initial={EMPTY_VALUES} submitLabel="Go" />);
    const customer = { ...EMPTY_VALUES, name: "Acme", taxId: "X", defaultTaxRate: "5", defaultLanguage: "en", defaultReminderSchedule: "on-due" };
    renderIn(
      <CustomerDetail
        locale={MY}
        customer={customer}
        taxIdCheck={{ status: "valid", checkedAt: at }}
        archived={false}
        limitReached
        deleteRefused
        editAction={noop}
        archiveAction={noop}
        unarchiveAction={noop}
        deleteAction={noop}
      />,
    );
    expect(screen.getByText("ကလိုင်းယင့် မရှိသေးပါ")).toBeTruthy();
    expect(screen.getByLabelText("ငွေတောင်းခံရန် အီးမေးလ် (လိုအပ်သည်)")).toBeTruthy();
    expect(screen.getByRole("button", { name: "ကလိုင်းယင့် ကို မော်ကွန်းတင်မည်" })).toBeTruthy();
    expect(screen.getByText(/နောက်ဆုံးစစ်ဆေးချိန် 2026-03-01 00:00 UTC/)).toBeTruthy();
    expect(screen.getByText("ပေးချေရမည့်ရက်တွင်")).toBeTruthy();
    expect(screen.queryByText(/customer/i)).toBeNull();
  });
});

describe("customer sections in Burmese", () => {
  it("renders contacts, notes and tags", () => {
    renderIn(<ContactsSection contacts={[]} saveAction={noop} removeAction={noop} removeRefused />);
    renderIn(<ContactForm action={noop} initial={emptyContactValues()} idPrefix="x" submitLabel="Go" />);
    const note = { id: "n1", text: "Hi", createdAt: at, updatedAt: new Date("2026-04-01T00:00:00Z") };
    renderIn(<NotesSection notes={[note]} saveAction={noop} removeAction={noop} removeConflict />);
    renderIn(<TagsSection tags={[]} suggestions={[]} addAction={noop} removeAction={noop} removeConflict />);
    expect(screen.getByRole("heading", { name: "ဆက်သွယ်ရန်ပုဂ္ဂိုလ်များ" })).toBeTruthy();
    expect(screen.getByText(/တွင် ပြင်ခဲ့သည်/)).toBeTruthy();
    expect(screen.getByText("တဂ် မရှိသေးပါ။")).toBeTruthy();
    expect(screen.getAllByText("သင် ပြင်ဆင်နေစဉ် ကလိုင်းယင့် အချက်အလက် ပြောင်းလဲသွားပါသည်။ ထပ်စမ်းကြည့်ပါ။")).toHaveLength(2);
  });
});
