import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { createPaymentRecordPages } from "./pages";

const mocks = vi.hoisted(() => ({ requireSession: vi.fn(), list: vi.fn(), language: "en" as "en" | "my" }));
vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => mocks.language }));

vi.mock("@invoice-builder/nextjs-auth", () => ({ createAuth: () => ({ requireSession: mocks.requireSession }) }));
vi.mock("@invoice-builder/nextjs-auth/actions", () => ({ selectApp: vi.fn() }));
vi.mock("./runtime", () => ({ createPaymentRecordRuntime: () => ({ getService: async () => ({ list: mocks.list }) }) }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<object>()),
  usePathname: () => "/payment-records",
}));

const pages = createPaymentRecordPages({
  appId: "small-business",
  actions: { importPaymentRecords: vi.fn(), paymentImportStatus: vi.fn() },
  signOut: vi.fn(),
});

const record = (hex: string, extra: Record<string, unknown> = {}) => ({
  _id: { toHexString: () => hex },
  date: new Date("2026-03-04T00:00:00Z"),
  amount: 125000,
  currency: "USD",
  reference: "INV-7",
  payer: "Acme",
  ...extra,
});

const show = async (params: Record<string, string | string[]> = {}) =>
  render((await pages.ReviewQueuePage({ searchParams: Promise.resolve(params) })) as ReactNode);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.language = "en";
  mocks.requireSession.mockResolvedValue({ userId: "u1" });
  mocks.list.mockResolvedValue([record("a"), record("b", { payer: "", reference: "", currency: "JPY", amount: 500 })]);
});

describe("review queue page", () => {
  it("lists the signed-in user's records as to review", async () => {
    await show();
    expect(mocks.list).toHaveBeenCalledWith("u1");
    const [, first, second] = screen.getAllByRole("row");
    expect(first.textContent).toContain("Acme");
    expect(first.textContent).toContain("INV-7");
    expect(first.textContent).toMatch(/USD\s1,250\.00/);
    expect(within(first).getByText("To review")).toBeTruthy();
    expect(second.textContent).toContain("—");
    expect(screen.getByRole("link", { name: "Import records" }).getAttribute("href")).toBe("/payment-records/import");
  });

  it("searches payer, reference, date and amount", async () => {
    await show({ q: " acme " });
    expect(screen.getAllByRole("row")).toHaveLength(2);
    expect(screen.getByText(/Showing 1 of 2/)).toBeTruthy();
  });

  it("says when nothing matches", async () => {
    await show({ q: "zzz" });
    expect(screen.getByRole("heading", { name: "No records match" })).toBeTruthy();
  });

  it("ignores a repeated search parameter", async () => {
    await show({ q: ["a", "b"] });
    expect(screen.getAllByRole("row")).toHaveLength(3);
  });

  it("offers the import when there are no records", async () => {
    mocks.list.mockResolvedValue([]);
    await show();
    expect(screen.getByRole("heading", { name: "No payment records yet" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Import records" }).getAttribute("href")).toBe("/payment-records/import");
  });

  it("reads nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("redirect"));
    await expect(show()).rejects.toThrow("redirect");
    await expect(pages.ImportPage()).rejects.toThrow("redirect");
    expect(mocks.list).not.toHaveBeenCalled();
  });
});

describe("import page", () => {
  it("shows the upload step", async () => {
    render((await pages.ImportPage()) as ReactNode);
    expect(screen.getByRole("heading", { name: "Import payment records" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "CSV file" })).toBeTruthy();
  });
});

describe("payment record pages in Burmese", () => {
  beforeEach(() => {
    mocks.language = "my";
  });

  it("shows the queue with Burmese headings and dates, and searches the dates as shown", async () => {
    await show({ q: "မတ်" });
    expect(screen.getByRole("columnheader", { name: "ငွေပေးသူ" })).toBeTruthy();
    expect(screen.getAllByRole("row")[1].textContent).toContain("မတ်");
    expect(screen.getByText(/2 ခုအနက် 2 ခု/)).toBeTruthy();
  });

  it("heads the import page", async () => {
    render((await pages.ImportPage()) as ReactNode);
    expect(screen.getByRole("heading", { name: "ငွေပေးချေမှု မှတ်တမ်းများ ထည့်သွင်းရန်" })).toBeTruthy();
  });
});
