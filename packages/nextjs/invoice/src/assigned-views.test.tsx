// @vitest-environment node
import { MongoClient } from "mongodb";
import { renderToStaticMarkup } from "react-dom/server";
import { InvoiceDetail } from "./invoice-detail-view";
import { InvoiceList } from "./invoice-list-view";
import { filterInvoices, parseInvoiceQuery } from "./list";
import { createInvoiceService } from "./service";
import { createInvoiceStore } from "./store";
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

describe("an assigned invoice", () => {
  it("shows its number and dates in the list, search and detail page", async () => {
    const server = await startMongo();
    const client = await new MongoClient(server.getUri()).connect();
    const at = new Date("2026-03-04T00:00:00Z");
    let clock = new Date("2026-01-01T00:00:00Z");
    const service = createInvoiceService(createInvoiceStore(client.db("views")), async () => true, () => clock);
    const created = await service.create("u1", values, [{ description: "Design", quantity: "1", unitPrice: "10" }]);
    const id = created.ok ? created.id : "";
    clock = at;
    await service.assignNumber("u1", id);
    const rows = (await service.list("u1")).map((row) => ({ ...row, customerName: "Acme" }));
    const found = filterInvoices(rows, parseInvoiceQuery({ q: "inv-0001" }));
    const detail = (await service.detail("u1", id))!;
    await client.close();
    await server.stop();

    const list = renderToStaticMarkup(<InvoiceList rows={found} total={1} query={{ q: "inv-0001" }} />);
    expect(list).toContain("INV-0001");
    expect(list).toContain("Mar 4, 2026");
    const page = renderToStaticMarkup(<InvoiceDetail invoice={detail} customerName="Acme" />);
    expect(page).toContain("Invoice INV-0001");
    expect(page).toMatch(/Issued<\/dt><dd>Mar 4, 2026/);
    expect(page).toMatch(/Due<\/dt><dd>Apr 3, 2026/);
  });
});
