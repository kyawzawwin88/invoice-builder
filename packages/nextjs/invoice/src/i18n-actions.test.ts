import type { Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { createInvoiceActions } from "./actions";
import { createInvoicePdfActions } from "./pdf-action";

const cookie = vi.hoisted(() => ({ language: "en" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: cookie.language }) }) }));
vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: async () => ({ userId: "u1" }) }),
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));

const service = {
  create: async () => ({ ok: false, errors: { customerId: "chooseCustomer" }, lineItemErrors: {} }),
  recordPayment: async () => ({ ok: false, reason: "invalid", errors: { reference: { key: "referenceLong", values: { max: 100 } } } }),
  reversePayment: async () => ({ ok: false, reason: "invalid", error: "reasonRequired" }),
  voidInvoice: async () => ({ ok: false, reason: "invalid", error: "reasonRequired" }),
  request: async () => ({ ok: false, error: "pdfVoid" }),
};

/** What each action answers a refused form with, in an app that uses `term`. */
async function refusals(language: string, term: Term) {
  cookie.language = language;
  const get = async () => service as never;
  const actions = createInvoiceActions(get, false, term);
  const form = new FormData();
  return {
    save: await actions.createInvoice(undefined, form),
    payment: await actions.recordPayment("a", undefined, form),
    reversal: await actions.reversePayment("a", undefined, form),
    voided: await actions.voidInvoice("a", undefined, form),
    pdf: await createInvoicePdfActions(get, undefined, term).requestInvoicePdf("a"),
  };
}

describe("refused actions", () => {
  it("answer in Burmese", async () => {
    const { save, payment, reversal, voided, pdf } = await refusals("my", "client");
    const shown = [save, payment, reversal, voided, pdf].map((state) => JSON.stringify(state));
    for (const text of shown) {
      expect(text).toMatch(/[က-႟]/);
    }
    expect(save).toMatchObject({ errors: { customerId: expect.stringContaining("ကလိုင်းယင့်") } });
  });

  it("use the app's term in English", async () => {
    await expect(refusals("en", "client")).resolves.toMatchObject({
      save: { errors: { customerId: "Choose a client" } },
      payment: { errors: { reference: "Reference must be at most 100 characters" } },
      reversal: { error: "Reason is required" },
      voided: { error: "Reason is required" },
      pdf: { error: "A void invoice has no PDF." },
    });
  });
});
