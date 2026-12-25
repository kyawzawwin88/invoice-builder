import type { Locale } from "@invoice-builder/nextjs-app-shell/i18n";
import { errorTexts } from "./error-text";
import type { IssuanceIssues, LineItemErrors, LineItemProblems, ShownIssues } from "./validation";

export function lineErrorTexts(rows: LineItemProblems, locale: Required<Locale>): LineItemErrors {
  return Object.fromEntries(Object.entries(rows).map(([index, found]) => [index, errorTexts(found, locale)]));
}

/** The issuance issues of a draft in the reader's words. */
export function issueTexts({ errors, lineItemErrors }: IssuanceIssues, locale: Required<Locale>): ShownIssues {
  return { errors: errorTexts(errors, locale), lineItemErrors: lineErrorTexts(lineItemErrors, locale) };
}
