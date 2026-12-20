import type { FieldName } from "./validation";

/** The customer fields a sync can fill. Everything else on a customer is left alone. */
export const SYNC_FIELDS = [
  "name",
  "billingEmail",
  "line1",
  "line2",
  "city",
  "region",
  "postalCode",
  "country",
  "taxId",
  "defaultCurrency",
  "defaultPaymentTerms",
] as const satisfies readonly FieldName[];

export type SyncField = (typeof SYNC_FIELDS)[number];

/** Customer field to the provider field key that fills it. A missing field is not synced. */
export type Mapping = Partial<Record<SyncField, string>>;

/** Values taken from one provider record, by customer field. */
export type SyncValues = Partial<Record<SyncField, string>>;

/** One provider customer, flattened to text fields. */
export interface ExternalRecord {
  id: string;
  fields: Readonly<Record<string, string>>;
}

/** An empty provider value here means "no value": the customer keeps its default. */
const DEFAULTED: ReadonlySet<SyncField> = new Set(["defaultCurrency", "defaultPaymentTerms"]);

/** The values a record gives to each mapped customer field, trimmed. */
export function mapRecord(record: ExternalRecord, mapping: Mapping): SyncValues {
  const values: SyncValues = {};
  for (const field of SYNC_FIELDS) {
    const key = mapping[field];
    if (key === undefined) {
      continue;
    }
    const text = (record.fields[key] ?? "").trim();
    if (text === "" && DEFAULTED.has(field)) {
      continue;
    }
    values[field] = field === "defaultCurrency" ? text.toUpperCase() : text;
  }
  return values;
}

/** A mapping built from a form: each `map-<field>` names a provider field, "" means not synced. */
export function readMapping(formData: FormData, providerFields: readonly string[]): Mapping {
  const mapping: Mapping = {};
  for (const field of SYNC_FIELDS) {
    const value = formData.get(`map-${field}`);
    if (typeof value === "string" && providerFields.includes(value)) {
      mapping[field] = value;
    }
  }
  return mapping;
}

/** Name and billing email identify a customer, so a mapping must keep both. */
export const mappingComplete = (mapping: Mapping): boolean =>
  mapping.name !== undefined && mapping.billingEmail !== undefined;
