// @vitest-environment node
import { createHash, createHmac } from "node:crypto";
import { createInvoicePdfCallbackRoute, createInvoicePdfRoute, invoicePdfCallbackUrl } from "./pdf-route";

const URL_ = "https://app.test/api/webhooks/invoice-pdf";
const env = {
  INVOICE_PDF_CALLBACK_BASE_URL: "https://app.test",
  QSTASH_CURRENT_SIGNING_KEY: "current-key",
  QSTASH_NEXT_SIGNING_KEY: "next-key",
};

const b64 = (data: Buffer | string) => Buffer.from(data).toString("base64url");

function sign(key: string, body: string) {
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: "Upstash", sub: URL_, exp: now + 300, nbf: now - 10, iat: now, jti: "j", body: createHash("sha256").update(body).digest("base64url") };
  const input = `${b64('{"alg":"HS256","typ":"JWT"}')}.${b64(JSON.stringify(claims))}`;
  return `${input}.${createHmac("sha256", key).update(input).digest("base64url")}`;
}

const service = { applyCallback: vi.fn(), download: vi.fn() };
const callback = createInvoicePdfCallbackRoute("freelancers", async () => service as never, env);
const ids = { invoiceId: "i1", ownerId: "u1", attemptId: "a1" };
const generated = { event: "invoice.pdf.generated", ...ids, pdfBase64: "JVBERg==" };
const failed = { event: "invoice.pdf.failed", ...ids, reason: "It broke." };

const post = (body: string, signature = sign("current-key", body)) =>
  callback.POST(new Request(URL_, { method: "POST", body, headers: { "Upstash-Signature": signature } }));

beforeEach(() => vi.clearAllMocks());

describe("invoice PDF callback route", () => {
  it.each([generated, failed])("applies a signed $event", async (event) => {
    expect((await post(JSON.stringify(event))).status).toBe(200);
    expect(service.applyCallback).toHaveBeenCalledWith(event);
  });

  it("answers 401 to a forged signature", async () => {
    const body = JSON.stringify(generated);
    expect((await post(body, sign("attacker", body))).status).toBe(401);
    expect(service.applyCallback).not.toHaveBeenCalled();
  });

  it.each([
    ["an unknown event", { ...generated, event: "invoice.pdf.other" }],
    ["an extra field", { ...failed, extra: 1 }],
    ["no attempt", { ...generated, attemptId: "" }],
    ["a PDF that is not base64", { ...generated, pdfBase64: "<>" }],
    ["a long reason", { ...failed, reason: "x".repeat(201) }],
  ])("answers 400 to %s and applies nothing", async (_name, event) => {
    expect((await post(JSON.stringify(event))).status).toBe(400);
    expect(service.applyCallback).not.toHaveBeenCalled();
  });

  it("refuses an oversized body", async () => {
    expect((await post("x".repeat(1_000_001))).status).toBe(413);
  });

  it("uses the app's own callback base URL", () => {
    const overridden = { ...env, INVOICE_PDF_CALLBACK_BASE_URL_SMALL_BUSINESS: "https://small.test/" };
    expect(invoicePdfCallbackUrl("small-business", overridden)).toBe("https://small.test/api/webhooks/invoice-pdf");
  });
});

describe("invoice PDF download route", () => {
  const auth = { requireSession: vi.fn() };
  const route = createInvoicePdfRoute(async () => service as never, auth as never);
  const get = () => route.GET(new Request("https://app.test/invoices/i1/pdf"), { params: Promise.resolve({ id: "i1" }) });

  it("returns the owner's PDF as an attachment no shared cache stores", async () => {
    auth.requireSession.mockResolvedValue({ userId: "u1" });
    service.download.mockResolvedValue({ pdf: Buffer.from("%PDF-1"), filename: "invoice-INV-1.pdf" });
    const response = await get();
    expect(service.download).toHaveBeenCalledWith("u1", "i1");
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="invoice-INV-1.pdf"');
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.text()).toBe("%PDF-1");
  });

  it("answers 404 when there is nothing to give", async () => {
    auth.requireSession.mockResolvedValue({ userId: "u1" });
    service.download.mockResolvedValue(null);
    expect((await get()).status).toBe(404);
  });

  it("returns no PDF without a session", async () => {
    auth.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(get()).rejects.toThrow("REDIRECT:/login");
    expect(service.download).not.toHaveBeenCalled();
  });
});
