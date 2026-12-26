// @vitest-environment node
import { catalogProblems } from "@invoice-builder/nextjs-app-shell/i18n/testing";
import { translateStored } from "@invoice-builder/nextjs-app-shell/i18n";
import * as messages from "./messages";

describe("timesheet catalog", () => {
  it("has the same keys and placeholders in both languages, none empty", () => {
    expect(catalogProblems(messages)).toEqual([]);
  });

  it("translates the detail of an option", () => {
    const detail = "2026-03-01 to 2026-03-31 · 160 hours";
    expect(translateStored(messages.TIMESHEET_MESSAGES, "my", detail)).toBe("2026-03-01 မှ 2026-03-31 အထိ · 160 နာရီ");
  });
});
