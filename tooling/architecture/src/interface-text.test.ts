import { resolve } from "node:path";
import { findText, hardcodedInterfaceText } from "./interface-text";

const repoRoot = resolve(import.meta.dirname, "../../..");
const fixtures = resolve(import.meta.dirname, "../fixtures/interface-text");

const inFile = (file: string, found: [number, string][]) =>
  found.map(([line, text]) => `packages/nextjs/lib/src/${file}:${line}: "${text}"`);

const MAPS_AND_CALLS = [
  ...inFile("calls.ts", [[2, "Upload failed"], [3, "Saved"], [4, "Still working"], [5, "Draft saved"], [6, "Copied"], [7, "Invoice sent"], [8, "Try again"]]),
  ...inFile("maps.ts", [[1, "Draft"], [1, "Paid"], [2, "Overdue by"], [3, "Sent"], [4, "Edit"], [5, "days left"], [6, "Nested words"], [7, "Frozen words"], [8, "Member words"], [9, "Assigned words"], [10, "One label"]]),
];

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
      ...MAPS_AND_CALLS,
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

  it("reads only the right side of &&, and both sides of || and ??", () => {
    const code = `const a = <p title={"Left one" && "Right one"} alt={"Left two" || "Right two"}>{"Left three" ?? "Right three"}</p>;`;
    const found = ["Right one", "Left two", "Right two", "Left three", "Right three"];
    expect(findText("x.tsx", code)).toEqual(found.map((text) => `x.tsx:1: "${text}"`));
  });

  it("reads a label map given by plain assignment, not by a compound operator", () => {
    const code = `view.statusLabels = { paid: "Assigned words" };
view.statusLabels ||= { paid: "Fallback words" };
view.statusLabels += { paid: "Added words" };
view.statusLabels === { paid: "Compared words" };`;
    expect(findText("x.ts", code)).toEqual(['x.ts:1: "Assigned words"']);
  });
});
