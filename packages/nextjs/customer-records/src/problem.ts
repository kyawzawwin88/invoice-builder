import { englishText, type Problem } from "@invoice-builder/nextjs-customer/i18n";
import { RECORD_ERRORS } from "./messages/record-errors";

export type RecordProblem = Problem<(typeof RECORD_ERRORS)["en"]>;

/** Why a record was not saved: `error` is the English of `problem`, and a page translates `problem`. */
export interface Refused {
  ok: false;
  error: string;
  problem: RecordProblem;
}

export const refused = (problem: RecordProblem): Refused => ({
  ok: false,
  error: englishText(RECORD_ERRORS, problem),
  problem,
});
