// @vitest-environment node
import { unbilledOnly } from "./billing";
import { billingDatabase, FIELDS, rowsFor } from "./billing-test-support";
import { paymentKeyOf } from "./reversal-rules";
import { createInvoicePdfService } from "./pdf-service";
import { createPdfJobStore } from "./pdf-store";
import { createInvoiceService } from "./service";
import { createInvoiceStore } from "./store";

const { context, service, draft, stored } = billingDatabase("billing_life");
const issued = async (sources: string[]) => {
  const id = await draft(sources);
  await service().issue("u1", id);
  return id;
};

describe("void and status changes", () => {
  it("releases the claim with the status and keeps the link", async () => {
    const id = await issued(["a"]);
    await service().voidInvoice("u1", id, "wrong hours");
    const doc = await stored(id);
    expect(doc).toMatchObject({ status: "void", lineItems: [{ sourceId: "a" }], snapshot: { lineItems: [{ sourceId: "a" }] } });
    expect(doc).not.toHaveProperty("billedSourceIds");
    expect((await service().issue("u1", await draft(["a"]))).ok).toBe(true);
  });

  it("keeps the claim through payment, reversal and overdue", async () => {
    const id = await issued(["a"]);
    const values = { amount: "5", date: new Date().toISOString().slice(0, 10), reference: "bank" };
    await expect(service().recordPayment("u1", id, values)).resolves.toMatchObject({ ok: true });
    const [payment] = (await stored(id))!.payments;
    await expect(service().reversePayment("u1", id, paymentKeyOf(payment), "bounced")).resolves.toMatchObject({ ok: true });
    await service().setStatus("u1", id, "overdue");
    await service().setStatus("u1", id, "paid");
    expect((await stored(id))!.billedSourceIds).toEqual(["a"]);
    await expect(service().issue("u1", await draft(["a"]))).resolves.toMatchObject({ ok: false });
  });

  it("never takes a sourced draft out of draft without issuing it", async () => {
    const id = await draft(["a"]);
    await expect(service().setStatus("u1", id, "issued")).resolves.toBe(false);
    await expect(service().setStatus("u1", id, "paid")).resolves.toBe(false);
    await expect(service().setStatus("u1", id, "draft")).resolves.toBe(true);
    expect((await stored(id))!.status).toBe("draft");
    await expect(service().setStatus("u1", await draft([""]), "issued")).resolves.toBe(true);
  });

  it("lets a series draft copy a billed source but not issue it", async () => {
    await issued(["a"]);
    const made = await service().createForSeries("u1", { seriesId: "s", period: "2026-03" }, FIELDS, rowsFor("a"));
    await expect(service().issue("u1", made.ok ? made.id : "")).resolves.toMatchObject({ ok: false, reason: "incomplete" });
  });
});

describe("selectable records", () => {
  const options = [{ id: "a", label: "A", detail: "" }, { id: "b", label: "B", detail: "" }];
  const list = async () => new Map([["c1", options]]);

  it("leaves out billed records, and offers them again after a void", async () => {
    const id = await issued(["a"]);
    const unbilled = unbilledOnly(createInvoiceStore(context.db), list);
    await expect(unbilled("u1", ["c1"])).resolves.toEqual(new Map([["c1", [options[1]]]]));
    await expect(unbilled("u2", ["c1"])).resolves.toEqual(new Map([["c1", options]]));
    await service().voidInvoice("u1", id, "wrong");
    await expect(unbilled("u1", ["c1"])).resolves.toEqual(new Map([["c1", options]]));
  });

  it("refuses to save a billed selection", async () => {
    await issued(["a"]);
    const selecting = createInvoiceService(createInvoiceStore(context.db), async () => true, undefined, list);
    await expect(selecting.create("u1", FIELDS, [], ["a"])).resolves.toMatchObject({ ok: false, invalidRecordIds: ["a"] });
    await expect(selecting.create("u1", FIELDS, [], ["b"])).resolves.toMatchObject({ ok: true });
  });
});

describe("the link stays private", () => {
  it("is in no detail, row or PDF data", async () => {
    const source = "secret-source-id";
    const id = await issued([source]);
    const publish = vi.fn();
    const pdf = createInvoicePdfService({
      invoices: createInvoiceStore(context.db),
      jobs: createPdfJobStore(context.db),
      publish,
      workerUrl: () => "https://worker.test/pdf",
      callbackUrl: () => "https://app.test/callback",
    });
    await expect(pdf.request("u1", id)).resolves.toMatchObject({ ok: true });
    const shown = [
      publish.mock.calls,
      await service().detail("u1", id),
      await service().list("u1"),
      await service().listForCustomer("u1", "c1"),
    ];
    expect(publish).toHaveBeenCalled();
    expect(JSON.stringify(shown)).not.toContain(source);
  });
});
