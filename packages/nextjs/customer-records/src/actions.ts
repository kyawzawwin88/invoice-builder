import type { Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import { createAuth } from "@invoice-builder/nextjs-auth";
import { problemText } from "@invoice-builder/nextjs-customer/i18n";
import { revalidatePath } from "next/cache";
import type { RecordKind, RecordValues } from "./definition";
import { wordsOf } from "./localized-kind";
import { RECORD_ERRORS } from "./messages/record-errors";
import type { RecordProblem } from "./problem";
import type { RecordService } from "./service";
import { readValues } from "./validation";

export interface RecordFormState {
  error?: string;
  saved?: boolean;
  /** The submitted values, so a refused save does not lose what the user typed. */
  values?: RecordValues;
}

const reader = async (term: Term) => ({ language: await getLanguage(), term });

/** A refusal in the reader's language, naming the kind's own words in it too. */
async function shown(problem: RecordProblem, term: Term, kind: RecordKind): Promise<string> {
  const locale = await reader(term);
  const words = wordsOf(kind, locale.language);
  const values = "values" in problem ? problem.values : {};
  const worded = Object.fromEntries(
    Object.entries(values).map(([name, value]) => [name, typeof value === "string" ? words.word(value) : value]),
  );
  return problemText(RECORD_ERRORS, { ...problem, values: worded } as RecordProblem, locale);
}

/** Server action bodies for records; the app's own `"use server"` file wraps them. */
export function createRecordActions(
  kinds: readonly RecordKind[],
  getService: () => Promise<RecordService>,
  term: Term = "customer",
) {
  const auth = createAuth();
  const page = (customerId: string) => `/customers/${customerId}`;

  async function saveRecord(customerId: string, kindName: string, _state: RecordFormState, formData: FormData): Promise<RecordFormState> {
    const user = await auth.requireSession();
    const kind = kinds.find((candidate) => candidate.kind === kindName);
    if (!kind) {
      return { error: problemText(RECORD_ERRORS, { key: "unknownKind" }, await reader(term)) };
    }
    const values = readValues(kind, formData);
    const recordId = formData.get("recordId");
    const result = await (
      await getService()
    ).save(user.userId, customerId, kind.kind, typeof recordId === "string" && recordId !== "" ? recordId : null, values);
    if (!result.ok) {
      return { error: await shown(result.problem, term, kind), values };
    }
    revalidatePath(page(customerId));
    return { saved: true };
  }

  async function removeRecord(customerId: string, kindName: string, recordId: string): Promise<void> {
    const user = await auth.requireSession();
    await (await getService()).remove(user.userId, customerId, kindName, recordId);
    revalidatePath(page(customerId));
  }

  return { saveRecord, removeRecord };
}

export type RecordActions = ReturnType<typeof createRecordActions>;
