import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";
import { LocaleProvider } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const clientPages = createTestPages("freelancers", undefined, undefined, undefined, undefined, undefined, undefined, "client");
const none = Promise.resolve({});
const show = (node: unknown, language: "en" | "my" = "en") =>
  render(
    <LocaleProvider language={language} term="client">
      {node as ReactNode}
    </LocaleProvider>,
  );

beforeEach(() => {
  mocks.language.mockReturnValue("en");
  mocks.countCustomers.mockResolvedValue(1);
  mocks.countInvoices.mockResolvedValue(2);
});

describe("workspace pages of an app that bills clients", () => {
  it("names clients on the dashboard", async () => {
    show(await clientPages.DashboardPage());
    expect(screen.getByRole("link", { name: "New client" })).toBeTruthy();
    expect(screen.getByText("Clients")).toBeTruthy();
  });

  it("names the client on the create page", async () => {
    show(await clientPages.NewCustomerPage());
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("New client");
  });
});

describe("workspace pages in Burmese", () => {
  beforeEach(() => {
    mocks.language.mockReturnValue("my");
  });

  it("shows the dashboard with the app's Burmese name and term", async () => {
    show(await clientPages.DashboardPage(), "my");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("အလွတ်တန်း လုပ်ကိုင်သူများ ဒက်ရှ်ဘုတ်");
    expect(screen.getByRole("link", { name: "ကလိုင်းယင့်အသစ်" })).toBeTruthy();
  });

  it("heads the import, sync and create pages", async () => {
    mocks.syncOverview.mockResolvedValue([]);
    show(await clientPages.ImportCustomersPage(), "my");
    show(await clientPages.SyncCustomersPage({ searchParams: none }), "my");
    show(await clientPages.NewCustomerPage(), "my");
    expect(screen.getAllByRole("heading", { level: 1 }).map((heading) => heading.textContent)).toEqual([
      "ကလိုင်းယင့်များ ထည့်သွင်းရန်",
      "ကလိုင်းယင့်များ ချိန်ကိုက်ရန်",
      "ကလိုင်းယင့်အသစ်",
    ]);
  });

  it("translates the link an app adds to the invoice list", async () => {
    mocks.listInvoices.mockResolvedValue([]);
    mocks.listSummaries.mockResolvedValue([]);
    const links = [{ href: "/payment-records", label: defineMessages({ label: "Review queue" }, { label: "စစ်ရန်စာရင်း" }) }];
    const pages = createTestPages("small-business", undefined, undefined, undefined, undefined, links, undefined, "customer");
    show(await pages.InvoicesPage({ searchParams: none }), "my");
    expect(screen.getByRole("link", { name: "စစ်ရန်စာရင်း" })).toBeTruthy();
  });

  it("labels the tabs of a client's page", async () => {
    mocks.getDetail.mockResolvedValue({ values: { name: "Acme", defaultCurrency: "USD", defaultPaymentTerms: "30" }, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([]);
    show(await clientPages.CustomerDetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: none }), "my");
    expect(screen.getByRole("tab", { name: "ငွေပေးချေမှု အလေ့အထ" })).toBeTruthy();
    expect(screen.getByText("ဤကလိုင်းယင့်အတွက် ထပ်ခါတလဲလဲ ငွေတောင်းခံလွှာ မရှိသေးပါ။")).toBeTruthy();
  });
});
