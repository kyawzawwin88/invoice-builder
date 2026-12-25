// @vitest-environment node
import { catalogProblems } from "@invoice-builder/nextjs-app-shell/i18n/testing";
import * as messages from "./messages";

describe("recurring invoicing catalogs", () => {
  it("has the same keys and placeholders in both languages, none empty", () => {
    expect(catalogProblems(messages)).toEqual([]);
  });
});
