import { translateStored, translator } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import { createAuth } from "@invoice-builder/nextjs-auth";
import { readImportHeaders } from "@invoice-builder/nextjs-customer";
import { CURRENCIES, MAX_IMPORT_BYTES } from "@invoice-builder/nextjs-customer/views";
import { DATE_FORMATS, mappingError, readMapping, suggestMapping, type Mapping } from "./fields";
import { ACTION_ERRORS, type ActionErrorKey } from "./messages/actions";
import { STORED_MESSAGES } from "./messages/stored";
import { NOT_STARTED, type ImportView, type PaymentRecordService, type StartResult } from "./service";

/** Where the import stands; the file text travels in `csv` so no step trusts an earlier one. */
export type ImportState =
  | { step: "upload"; error: string }
  | { step: "map"; csv: string; headers: string[]; mapping: Mapping; dateFormat: string; currency: string; error?: string }
  | { step: "job"; jobId: string }
  | undefined;

const upload = (error: string): ImportState => ({ step: "upload", error });

const actionError = async (key: ActionErrorKey) => translator(ACTION_ERRORS, { language: await getLanguage() })(key);
const storedError = async (error: string) => translateStored(STORED_MESSAGES, await getLanguage(), error);

/** The file of the upload step, else the text posted back by the mapping step; null without either. */
async function readCsv(formData: FormData): Promise<string | null> {
  if (formData.get("step") !== "upload") {
    const posted = formData.get("csv");
    return typeof posted === "string" ? posted : "";
  }
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return null;
  }
  // Checked before the text is read; `readImportHeaders` checks the text again.
  return file.size > MAX_IMPORT_BYTES ? " ".repeat(MAX_IMPORT_BYTES + 1) : file.text();
}

export function createPaymentRecordActionsFor(
  getService: () => Promise<PaymentRecordService>,
  auth = createAuth(),
) {
  /** Upload and map the columns here; the file is then parsed by the worker in the background. */
  async function importPaymentRecords(_state: ImportState, formData: FormData): Promise<ImportState> {
    const user = await auth.requireSession();
    const csv = await readCsv(formData);
    if (csv === null) {
      return upload(await actionError("chooseFile"));
    }
    const parsed = readImportHeaders(csv, "payment");
    if (!parsed.ok) {
      return upload(await storedError(parsed.error));
    }
    const { headers } = parsed;
    if (formData.get("step") === "upload") {
      return { step: "map", csv, headers, mapping: suggestMapping(headers), dateFormat: "", currency: "" };
    }
    const mapping = readMapping(formData, headers.length);
    const dateFormat = DATE_FORMATS.find((format) => format === formData.get("dateFormat"));
    const currency = CURRENCIES.find((code) => code === formData.get("currency"));
    const again = (error: string): ImportState =>
      ({ step: "map", csv, headers, mapping, dateFormat: dateFormat ?? "", currency: currency ?? "", error });
    const error = mappingError(mapping);
    if (error || !dateFormat || !currency) {
      return again(await actionError(error ?? "chooseSettings"));
    }
    // Connecting to the database can fail too, and must not lose the mapping step.
    const started = await getService()
      .then((service) => service.startImport(user.userId, csv, mapping, { dateFormat, currency }))
      .catch((): StartResult => ({ ok: false, error: NOT_STARTED }));
    return started.ok ? { step: "job", jobId: started.jobId } : again(await storedError(started.error));
  }

  /** The state of one of the user's imports; the page polls it until it is done. */
  async function paymentImportStatus(jobId: string): Promise<ImportView | null> {
    const user = await auth.requireSession();
    return (await getService()).status(user.userId, String(jobId));
  }

  return { importPaymentRecords, paymentImportStatus };
}

export type PaymentRecordActions = ReturnType<typeof createPaymentRecordActionsFor>;
