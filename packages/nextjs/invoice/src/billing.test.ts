// @vitest-environment node
import { ObjectId } from "mongodb";
import { billingDatabase } from "./billing-test-support";
import { BILLING_TEXT } from "./billing";
import { createInvoiceStore } from "./store";

const { context, service, draft, stored, numbersTaken, issuedWithoutClaim } = billingDatabase("billing");
const issue = (id: string, ownerId = "u1") => service().issue(ownerId, id);
const refusedLine = (index: number, description: string) => ({
  ok: false,
  reason: "incomplete",
  errors: {},
  lineItemErrors: { [index]: { description } },
});

describe("issuing claims the sources", () => {
  it("keeps each line's source and claims the distinct ids", async () => {
    const id = await draft(["a", "", "b"]);
    expect((await issue(id)).ok).toBe(true);
    const doc = await stored(id);
    expect(doc!.billedSourceIds).toEqual(["a", "b"]);
    expect(doc!.snapshot.lineItems.map((line: { sourceId?: string }) => line.sourceId)).toEqual(["a", undefined, "b"]);
  });

  it("claims nothing for typed lines, however many such invoices there are", async () => {
    for (const id of [await draft([""]), await draft([""])]) {
      expect((await issue(id)).ok).toBe(true);
      expect(await stored(id)).not.toHaveProperty("billedSourceIds");
    }
  });

  it("refuses a billed source, names the line and takes no number", async () => {
    await issue(await draft(["a"]));
    const second = await draft(["", "a"]);
    const before = await stored(second);
    const refusal = refusedLine(1, "Already billed on invoice INV-0001. Delete this line to issue.");
    await expect(issue(second)).resolves.toEqual(refusal);
    await expect(service().issuanceCheck("u1", second)).resolves.toEqual(refusal);
    await expect(service().assignNumber("u1", second)).resolves.toEqual(refusal);
    expect(await stored(second)).toEqual(before);
    expect(await numbersTaken()).toBe(1);
  });

  it("returns the first invoice when the winning request is repeated", async () => {
    const id = await draft(["a"]);
    const first = await issue(id);
    await expect(issue(id)).resolves.toEqual(first);
  });
});

describe("other refusals and owners", () => {
  it("refuses two lines from one source, keeping the row's own errors", async () => {
    const id = await draft(["a", "", "a", "a"]);
    const message = "Same source as line item 1. Delete one of the two lines to issue.";
    await expect(issue(id)).resolves.toMatchObject({
      lineItemErrors: { 2: { description: message }, 3: { description: message } },
    });
    await context.db.collection("invoices").updateOne({ _id: new ObjectId(id) }, { $set: { "lineItems.2.quantity": 0 } });
    await expect(issue(id)).resolves.toMatchObject({
      lineItemErrors: { 2: { description: message, quantity: expect.any(String) } },
    });
    expect(await numbersTaken()).toBe(0);
  });

  it("neither blocks nor reveals another owner's source", async () => {
    expect((await issue(await draft(["a"], "u2"), "u2")).ok).toBe(true);
    const mine = await draft(["a"]);
    await expect(createInvoiceStore(context.db).findBilled("u1", ["a"])).resolves.toEqual(new Map());
    expect((await issue(mine)).ok).toBe(true);
  });

  it("has words for an invoice without a number", () => {
    expect(BILLING_TEXT.billed(undefined)).toBe("Already billed on another invoice. Delete this line to issue.");
  });

  it("still fails loudly on a duplicate invoice number", async () => {
    const taken = await draft([""]);
    await issue(taken);
    await context.db.collection("invoice_number_counters").deleteMany({});
    await expect(issue(await draft(["a"]))).rejects.toThrow("E11000");
  });
});

describe("invoices issued by the previous version", () => {
  it("counts their sources as billed without a claim", async () => {
    const old = await draft(["a"]);
    await issue(old);
    await issuedWithoutClaim(old);
    await expect(issue(await draft(["a"]))).resolves.toMatchObject({ ok: false, reason: "incomplete" });
  });

  it("releases them when they are void", async () => {
    const old = await draft(["a"]);
    await issue(old);
    await issuedWithoutClaim(old);
    await service().voidInvoice("u1", old, "wrong");
    expect((await issue(await draft(["a"]))).ok).toBe(true);
  });

  it("counts one whose status was set back to draft", async () => {
    const old = await draft(["a"]);
    await issue(old);
    await issuedWithoutClaim(old);
    await service().setStatus("u1", old, "draft");
    await expect(issue(await draft(["a"]))).resolves.toMatchObject({ ok: false });
  });
});
