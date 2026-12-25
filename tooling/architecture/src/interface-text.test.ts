import { resolve } from "node:path";
import { findText, hardcodedInterfaceText } from "./interface-text";

const repoRoot = resolve(import.meta.dirname, "../../..");
const fixtures = resolve(import.meta.dirname, "../fixtures/interface-text");

describe("interface text", () => {
  it("is never hardcoded in the apps or the Next.js packages", () => {
    expect(hardcodedInterfaceText(repoRoot)).toEqual([]);
  });

  it("is reported with its file and line", () => {
    const page = "apps/alpha/src/app/page.tsx";
    const at = (line: number, text: string) => `${page}:${line}: "${text}"`;
    expect(hardcodedInterfaceText(resolve(fixtures, "violating"))).toEqual([
      at(1, "Customers"),
      at(5, "Customer list"),
      at(6, "Customers"),
      at(7, "Search"),
      at(7, "Please wait"),
      at(7, "found"),
      at(8, "Company logo"),
      at(9, "Name"),
      at(9, "Saving"),
      at(9, "Save"),
      at(10, "Loading"),
      at(11, "invoices"),
      'packages/nextjs/lib/src/actions.ts:1: "Choose a file to import."',
    ]);
  });

  it("passes localized code, catalogues, bilingual definitions and tests", () => {
    expect(hardcodedInterfaceText(resolve(fixtures, "localized"))).toEqual([]);
  });

  it("reads choices, joins and lists, and ignores comparisons", () => {
    const code = `const a = <p title={x ?? ("One" as string)} alt={y === "two" ? z : ["Three"].join()}>{(q || "Four") satisfies string}</p>;
const b = { "aria-label": x + "Five", [key]: "Six" };
const c = <p title={y === "two"} alt={/* none */} />;
const d = <ul>{["Seven"]}</ul>;`;
    expect(findText("x.tsx", code)).toEqual(['x.tsx:1: "One"', 'x.tsx:1: "Four"', 'x.tsx:2: "Five"', 'x.tsx:4: "Seven"']);
  });
});
