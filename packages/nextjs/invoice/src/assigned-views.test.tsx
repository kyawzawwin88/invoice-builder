// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { InvoiceDetail } from "./invoice-detail-view";
import { InvoiceList } from "./invoice-list-view";
import { filterInvoices, parseInvoiceQuery } from "./list";
import { createInvoiceRuntime } from "./runtime";
import { startMongo } from "./test-support";

const values = {
  sellerName: "Ada Studio",
  sellerBillingAddress: "9 Quay",
  customerId: "c1",
  currency: "EUR",
  paymentTerms: "30",
  billingAddress: "1 Main St",
  taxRate: "",
  language: "",
  reminderSchedule: "",
};

const lines = [{ description: "Design", quantity: "1", unitPrice: "10" }];

/** Creates and assigns a draft through the app runtime, then reads what the pages read. */
async function assigned(uri: string) {
  const runtime = createInvoiceRuntime("small-business", async () => true);
  try {
    const service = await runtime.getInvoiceService({ MONGODB_URI: uri, MONGODB_DB: "views" });
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const created = await service.create("u1", values, lines);
    const id = created.ok ? created.id : "";
    vi.setSystemTime(new Date("2026-03-04T00:00:00Z"));
    await service.assignNumber("u1", id);
    return { rows: await service.list("u1"), detail: (await service.detail("u1", id))! };
  } finally {
    await runtime.closeInvoiceRuntime();
  }
}

describe("an assigned invoice", () => {
  it("shows its number and dates in the list, search and detail page", async () => {
    const server = await startMongo();
    vi.useFakeTimers({ toFake: ["Date"] });
    const read = await assigned(server.getUri()).finally(async () => {
      vi.useRealTimers();
      await server.stop();
    });
    const rows = read.rows.map((row) => ({ ...row, customerName: "Acme" }));
    const found = filterInvoices(rows, parseInvoiceQuery({ q: "inv-0001" }));
    const { detail } = read;

    const list = renderToStaticMarkup(<InvoiceList locale={{ language: "en", term: "customer" }} rows={found} total={1} query={{ q: "inv-0001" }} />);
    expect(list).toContain("INV-0001");
    expect(list).toContain("Mar 4, 2026");
    const page = renderToStaticMarkup(<InvoiceDetail locale={{ language: "en", term: "customer" }} reversePayment={vi.fn()} invoice={detail} customerName="Acme" />);
    expect(page).toContain("Invoice INV-0001");
    expect(page).toMatch(/Issued<\/dt><dd>Mar 4, 2026/);
    expect(page).toMatch(/Due<\/dt><dd>Apr 3, 2026/);
  });
});
