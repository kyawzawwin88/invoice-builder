import {
  CSV_JOB_EVENTS,
  MAX_MESSAGE_BYTES,
  callbackEventSchema,
  exportRequestedSchema,
  importRequestedSchema,
} from "./csv-job-contracts";
import { FIELD_NAMES } from "./validation";

const row = Object.fromEntries(FIELD_NAMES.map((name) => [name, ""]));
const importRequested = {
  event: CSV_JOB_EVENTS.importRequested,
  jobId: "j1",
  ownerId: "u1",
  callbackUrl: "https://app.test/api/webhooks/customer-csv",
  csv: "Name\nAcme\n",
  mapping: ["name", ""],
};
const exportRequested = {
  event: CSV_JOB_EVENTS.exportRequested,
  jobId: "j2",
  ownerId: "u1",
  callbackUrl: "https://app.test/api/webhooks/customer-csv",
  customers: [{ name: "Acme", billingEmail: "a@x.test", address: "", taxId: "", currency: "USD", tags: ["vip"], archived: false, created: "2026-01-02" }],
};

describe("requested events", () => {
  it("accept an import and an export request", () => {
    expect(importRequestedSchema.safeParse(importRequested).success).toBe(true);
    expect(exportRequestedSchema.safeParse(exportRequested).success).toBe(true);
    expect(exportRequestedSchema.safeParse({ ...exportRequested, customers: [] }).success).toBe(true);
  });

  it.each([
    ["a wrong event name", { ...importRequested, event: "customer.csv.import.other" }],
    ["a missing owner", { ...importRequested, ownerId: "" }],
    ["a callback that is not a URL", { ...importRequested, callbackUrl: "nope" }],
    ["an empty file", { ...importRequested, csv: "" }],
    ["an unknown field in the mapping", { ...importRequested, mapping: ["nope"] }],
    ["an extra key", { ...importRequested, extra: 1 }],
  ])("reject %s for an import", (_name, payload) => {
    expect(importRequestedSchema.safeParse(payload).success).toBe(false);
  });

  it("reject a customer with a missing or mistyped key", () => {
    const [customer] = exportRequested.customers;
    expect(exportRequestedSchema.safeParse({ ...exportRequested, customers: [{ ...customer, archived: "yes" }] }).success).toBe(false);
    expect(exportRequestedSchema.safeParse({ ...exportRequested, customers: [{ ...customer, tags: undefined }] }).success).toBe(false);
  });
});

describe("callbackEventSchema", () => {
  const parsed = { event: CSV_JOB_EVENTS.importParsed, jobId: "j1", ownerId: "u1", rows: [row] };
  const importFailed = { event: CSV_JOB_EVENTS.importFailed, jobId: "j1", ownerId: "u1", reason: "The file could not be read" };
  const generated = { event: CSV_JOB_EVENTS.exportGenerated, jobId: "j2", ownerId: "u1", csvBase64: "TmFtZQ==" };
  const exportFailed = { event: CSV_JOB_EVENTS.exportFailed, jobId: "j2", ownerId: "u1", reason: "Too many" };

  it("accepts each of the worker's answers", () => {
    for (const answer of [parsed, importFailed, generated, exportFailed]) {
      expect(callbackEventSchema.safeParse(answer).success).toBe(true);
    }
  });

  it.each([
    ["a request event", importRequested],
    ["an unknown event", { ...parsed, event: "customer.csv.other" }],
    ["a missing owner", { ...parsed, ownerId: "" }],
    ["no rows", { ...parsed, rows: [] }],
    ["more than 1000 rows", { ...parsed, rows: Array.from({ length: 1001 }, () => row) }],
    ["a row with a missing field", { ...parsed, rows: [{ name: "Acme" }] }],
    ["a row with an extra key", { ...parsed, rows: [{ ...row, admin: "1" }] }],
    ["a row cell that is not text", { ...parsed, rows: [{ ...row, name: 1 }] }],
    ["an empty reason", { ...importFailed, reason: "" }],
    ["a CSV that is not base64", { ...generated, csvBase64: "not base64!" }],
    ["an empty CSV", { ...generated, csvBase64: "" }],
    ["a CSV with incomplete base64 groups", { ...generated, csvBase64: "QUJDR" }],
    ["a CSV with missing padding", { ...generated, csvBase64: "QUI" }],
    ["a CSV with padding in the middle", { ...generated, csvBase64: "QQ==QUJD" }],
    ["a CSV over the queue limit", { ...generated, csvBase64: "A".repeat(MAX_MESSAGE_BYTES + 1) }],
  ])("rejects %s", (_name, payload) => {
    expect(callbackEventSchema.safeParse(payload).success).toBe(false);
  });
});
