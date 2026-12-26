import { buildBreadcrumbs as build } from "./breadcrumb-trail";
import { translator } from "./i18n/translate";
import { BREADCRUMB_MESSAGES } from "./messages/breadcrumbs";

const buildBreadcrumbs = (path: string) => build(path, translator(BREADCRUMB_MESSAGES, { language: "en", term: "customer" }));

const labels = (path: string) => buildBreadcrumbs(path).map((c) => c.label);

describe("buildBreadcrumbs", () => {
  it("is only the Dashboard root on the dashboard", () => {
    expect(buildBreadcrumbs("/dashboard")).toEqual([{ label: "Dashboard", href: "/dashboard" }]);
  });

  it("roots every other trail at Dashboard", () => {
    expect(buildBreadcrumbs("/customers")).toEqual([
      { label: "Dashboard", href: "/dashboard" },
      { label: "Customers", href: "/customers" },
    ]);
  });

  it.each([
    ["/customers/new", ["Dashboard", "Customers", "New"]],
    ["/customers/import", ["Dashboard", "Customers", "Import"]],
    ["/customers/sync", ["Dashboard", "Customers", "Sync"]],
    ["/customers/abc123", ["Dashboard", "Customers", "Details"]],
    ["/customers/abc123/edit", ["Dashboard", "Customers", "Details", "Edit"]],
    ["/invoices/new", ["Dashboard", "Invoice", "New"]],
    ["/payment-records/import", ["Dashboard", "Payment records", "Import"]],
  ])("labels %s", (path, expected) => {
    expect(labels(path)).toEqual(expected);
  });

  it("links each ancestor to its own route", () => {
    expect(buildBreadcrumbs("/customers/abc123/edit").map((c) => c.href)).toEqual([
      "/dashboard",
      "/customers",
      "/customers/abc123",
      "/customers/abc123/edit",
    ]);
  });

  it("links Invoice and an invoice's own page on the invoice routes", () => {
    expect(labels("/invoices/i1")).toEqual(["Dashboard", "Invoice", "Details"]);
    expect(buildBreadcrumbs("/invoices/i1/edit")).toEqual([
      { label: "Dashboard", href: "/dashboard" },
      { label: "Invoice", href: "/invoices" },
      { label: "Details", href: "/invoices/i1" },
      { label: "Edit", href: "/invoices/i1/edit" },
    ]);
  });

  it("ignores trailing and repeated slashes", () => {
    expect(labels("//customers//")).toEqual(["Dashboard", "Customers"]);
  });
});
