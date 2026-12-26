// @vitest-environment node
import { readdirSync } from "node:fs";
import { catalogProblems } from "@invoice-builder/nextjs-app-shell/i18n/testing";

const files = readdirSync(import.meta.dirname).filter((file) => !file.includes(".test."));

describe("customer records catalogs", () => {
  it.each(files)("%s has the same keys and placeholders in both languages, none empty", async (file) => {
    expect(catalogProblems(await import(`./${file.replace(/\.ts$/, "")}.ts`))).toEqual([]);
  });
});
