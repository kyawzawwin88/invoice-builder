import { csvField } from "./csv";
import { FIELD_NAMES, LABELS, type FieldValues } from "./validation";

/** Download filename of the sample file offered on the import page. */
export const SAMPLE_CSV_FILENAME = "customers-sample.csv";

/** One example customer the importer accepts; every field the importer knows has a value. */
export const SAMPLE_ROW: FieldValues = {
  name: "Acme Ltd",
  billingEmail: "billing@acme.example",
  line1: "1 Example Street",
  line2: "Suite 100",
  city: "London",
  region: "Greater London",
  postalCode: "E1 6AN",
  country: "United Kingdom",
  taxId: "GB123456789",
  defaultCurrency: "GBP",
  defaultPaymentTerms: "30",
  defaultTaxRate: "20",
  defaultLanguage: "en",
  defaultReminderSchedule: "on-due",
};

/** The sample file: a header of the importer's field labels, then the example row. */
export function sampleCsv(): string {
  const line = (cells: readonly string[]) => cells.map(csvField).join(",");
  return `${line(FIELD_NAMES.map((name) => LABELS[name]))}\r\n${line(FIELD_NAMES.map((name) => SAMPLE_ROW[name]))}\r\n`;
}

/** A data URL for the sample file, so the link needs no route or request. */
export function sampleCsvHref(): string {
  return `data:text/csv;charset=utf-8,${encodeURIComponent(sampleCsv())}`;
}
