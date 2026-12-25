import type { Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import { createAuth } from "@invoice-builder/nextjs-auth";
import type { CsvJobService, CsvJobView } from "./csv-job-service";
import { readImportHeaders, readMapping, suggestMapping, type ImportProblem, type Mapping } from "./import";
import { IMPORT_ERRORS } from "./messages/import-errors";
import { problemText, storedText } from "./problem";
import { LABELS } from "./validation";

/** Where the CSV import stands; the file text travels in `csv` so no step trusts an earlier one. */
export type ImportState =
  | { step: "upload"; error: string }
  | { step: "map"; csv: string; headers: string[]; mapping: Mapping; error?: string }
  | { step: "job"; jobId: string }
  | undefined;

/** Gets the app's CSV job service; the actions never know which app they serve. */
export type GetCsvJobService = () => Promise<CsvJobService>;

export function createCsvImportActions(getCsvJobs: GetCsvJobService, term: Term = "customer") {
  const auth = createAuth();
  const locale = async () => ({ language: await getLanguage(), term });
  const shown = async (problem: ImportProblem) => problemText(IMPORT_ERRORS, problem, await locale());

  /**
   * Upload and map the columns here; the import itself is handed to the worker as a background job,
   * which applies the same service rules as `createCustomer` to every row.
   */
  async function importCustomers(_state: ImportState, formData: FormData): Promise<ImportState> {
    const user = await auth.requireSession();
    const step = formData.get("step");
    const upload = formData.get("file");
    const posted = formData.get("csv");
    if (step === "upload" && (!(upload instanceof File) || upload.size === 0)) {
      return { step: "upload", error: await shown({ key: "chooseFile" }) };
    }
    const csv = upload instanceof File && step === "upload" ? await upload.text() : typeof posted === "string" ? posted : "";
    const parsed = readImportHeaders(csv);
    if (!parsed.ok) {
      return { step: "upload", error: await shown(parsed.problem) };
    }
    const { headers } = parsed;
    if (step === "upload") {
      return { step: "map", csv, headers, mapping: suggestMapping(headers, LABELS) };
    }
    const mapping = readMapping(formData, headers.length);
    if (!mapping) {
      const error = await shown({ key: "mapOnce" });
      return { step: "map", csv, headers, mapping: suggestMapping(headers, LABELS), error };
    }
    const started = await (await getCsvJobs()).startImport(user.userId, csv, mapping);
    return started.ok
      ? { step: "job", jobId: started.jobId }
      : { step: "map", csv, headers, mapping, error: storedText([IMPORT_ERRORS], started.error, await locale()) };
  }

  /** The state of one of the user's import or export jobs; the page polls it until it is done. */
  async function csvJobStatus(jobId: string): Promise<CsvJobView | null> {
    const user = await auth.requireSession();
    return (await getCsvJobs()).status(user.userId, jobId);
  }

  return { importCustomers, csvJobStatus };
}
