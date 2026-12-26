// @vitest-environment node
import { readdirSync } from "node:fs";
import { APPS } from "../catalog";
import { catalogProblems } from "../i18n/testing";
import { APP_NAMES, APP_USE_CASES } from "./apps";

const files = readdirSync(import.meta.dirname).filter((file) => !file.includes(".test."));

describe("app-shell catalogs", () => {
  it.each(files)("%s has the same keys and placeholders in both languages, none empty", async (file) => {
    expect(catalogProblems(await import(`./${file.replace(/\.ts$/, "")}.ts`))).toEqual([]);
  });

  it("names every app and its use case", () => {
    expect(Object.keys(APP_NAMES.en)).toEqual(Object.keys(APPS));
    expect(Object.keys(APP_USE_CASES.en)).toEqual(Object.keys(APPS));
  });
});
