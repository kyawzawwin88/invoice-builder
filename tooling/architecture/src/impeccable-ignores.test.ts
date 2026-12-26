import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** The skill script has no package of its own, so its glob matcher is tested here. */
const copies = [".agents", ".claude", ".cursor"].map((dir) =>
  fileURLToPath(new URL(`../../../${dir}/skills/impeccable/scripts/live-browser-ignores.js`, import.meta.url)),
);

type Resolve = (options: { ignores: unknown; pathname: string }) => { skipScan: boolean };

let resolve: Resolve;
beforeAll(async () => {
  await import(/* @vite-ignore */ copies[0]);
  resolve = (globalThis as unknown as { __IMPECCABLE_LIVE_IGNORES__: { resolveDetectIgnores: Resolve } })
    .__IMPECCABLE_LIVE_IGNORES__.resolveDetectIgnores;
});

const matches = (glob: string, pathname: string) => resolve({ ignores: { ignoreFiles: [glob] }, pathname }).skipScan;

describe("impeccable ignore matcher", () => {
  it("has byte-identical copies", () => {
    const [first, ...others] = copies.map((path) => readFileSync(path, "utf8"));
    for (const other of others) expect(other).toBe(first);
  });

  it.each([
    ["pages/*.html", "/pages/a.html", true],
    ["pages/*.html", "/pages/x/a.html", false],
    ["pages/**/a.html", "/pages/a.html", true],
    ["pages/**/a.html", "/pages/x/y/a.html", true],
    ["pages/**", "/pages/x/y/a.html", true],
    ["pages**", "/pages/x/a.html", true],
    ["a?.html", "/ab.html", true],
    ["a?.html", "/a.html", false],
    ["{home,about}.html", "/about.html", true],
    ["{home,about}.html", "/contact.html", false],
    ["{a.b,c+}.html", "/c+.html", true],
    ["{a.b,c+}.html", "/aXb.html", false],
    ["{a*,b}.html", "/aaa.html", true],
    ["a.html", "/aXhtml", false],
    ["a+(1)[x]$^|.html", "/a+(1)[x]$^|.html", true],
    ["a\\b.html", "/a\\b.html", true],
    ["{a.html", "/{a.html", true],
    ["{*}.html", "/a.html", false],
  ])("matches %s against %s: %s", (glob, pathname, expected) => {
    expect(matches(glob, pathname)).toBe(expected);
  });
});
