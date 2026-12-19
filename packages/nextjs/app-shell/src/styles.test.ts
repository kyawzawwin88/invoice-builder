import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

describe("shared form styles", () => {
  it.each([
    ["styled fields", ":is(input, select, textarea)"],
    ["styled labels", "form:not(.ib-search)) label"],
    ["styled primary button", "form:not(.ib-search)) button"],
    ["visible field focus", ":is(input, select, textarea):focus-visible"],
    ["visible button focus", "button:focus-visible"],
    ["error text", '[role="alert"]'],
  ])("covers %s for every form in the app shell", (_name, selector) => {
    expect(css).toContain(selector);
  });
});
