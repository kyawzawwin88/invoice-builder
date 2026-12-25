/** The record fields a CSV column can fill. The Go worker knows the same names. */
export const PAYMENT_FIELDS = ["date", "amount", "reference", "payer", "currency"] as const;
export type PaymentField = (typeof PAYMENT_FIELDS)[number];

export const FIELD_LABELS: Record<PaymentField, string> = {
  date: "Date",
  amount: "Amount",
  reference: "Reference",
  payer: "Payer",
  currency: "Currency",
};

/** The user says how the file writes dates, so an ambiguous one is never guessed. */
export const DATE_FORMATS = ["YYYY-MM-DD", "DD/MM/YYYY", "MM/DD/YYYY"] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

/** For each CSV column, the record field it fills, or "" to ignore it. */
export type Mapping = readonly (PaymentField | "")[];

/** Maps a header that names a field, each field once; other columns are ignored. */
export function suggestMapping(headers: readonly string[]): Mapping {
  const taken = new Set<PaymentField>();
  return headers.map((header) => {
    const match = PAYMENT_FIELDS.find((name) => name === header.toLowerCase() && !taken.has(name));
    if (match) {
      taken.add(match);
    }
    return match ?? "";
  });
}

/** The mapping as posted; anything that is not a field name ignores its column. */
export function readMapping(formData: FormData, columns: number): Mapping {
  return Array.from({ length: columns }, (_, index): PaymentField | "" => {
    const value = formData.get(`map-${index}`);
    return PAYMENT_FIELDS.find((name) => name === value) ?? "";
  });
}

/** Why a mapping cannot be imported, or undefined when it can. */
export function mappingError(mapping: Mapping): string | undefined {
  const used = mapping.filter(Boolean);
  if (new Set(used).size !== used.length) {
    return "Map each field to one column only.";
  }
  return used.includes("date") && used.includes("amount") ? undefined : "Choose the date column and the amount column.";
}
