export type FieldType = "text" | "date" | "amount" | "percent" | "select" | "reference";

interface FieldBase {
  name: string;
  label: string;
  required: boolean;
  /** A `date` field that must not be earlier than this other date field. */
  notBefore?: string;
}

/** One field of a record kind; the definition drives validation, storage and the form. */
export type FieldDef =
  | (FieldBase & { type: "text" | "date" | "amount" | "percent" })
  /** The allowed values of a `select` field. */
  | (FieldBase & { type: "select"; options: readonly string[] })
  /** A `reference` field holds the id of a record of the kind `refKind`. */
  | (FieldBase & { type: "reference"; refKind: string });

/** The words of a record kind in another language. */
export interface RecordKindText {
  title: string;
  noun: string;
  /** By field name. */
  fields: Readonly<Record<string, string>>;
  /** By stored value, for the values of `select` fields. The stored value does not change. */
  options?: Readonly<Record<string, string>>;
}

/** A kind of record kept on a customer, such as a placement or a contract. */
export interface RecordKind {
  kind: string;
  title: string;
  /** Singular noun for buttons, such as "placement". */
  noun: string;
  fields: readonly FieldDef[];
  /** The Burmese words; `title`, `noun` and the field labels above are the English ones. */
  my?: RecordKindText;
}

export type RecordValues = Readonly<Record<string, string>>;

export interface CustomerRecord {
  id: string;
  kind: string;
  values: RecordValues;
}

/** Contracts and projects: the same two kinds serve every app that tracks them. */
export const CONTRACT: RecordKind = {
  kind: "contract",
  title: "Contracts",
  noun: "contract",
  fields: [
    { name: "title", label: "Title", type: "text", required: true },
    { name: "reference", label: "Reference", type: "text", required: true },
    { name: "startDate", label: "Start date", type: "date", required: true },
    { name: "endDate", label: "End date", type: "date", required: false, notBefore: "startDate" },
    { name: "value", label: "Value", type: "amount", required: true },
  ],
  my: {
    title: "စာချုပ်များ",
    noun: "စာချုပ်",
    fields: { title: "ခေါင်းစဉ်", reference: "ရည်ညွှန်းနံပါတ်", startDate: "စတင်ရက်", endDate: "ပြီးဆုံးရက်", value: "တန်ဖိုး" },
  },
};

export const PROJECT_STATUSES = ["Planned", "Active", "On hold", "Completed"] as const;

export const PROJECT: RecordKind = {
  kind: "project",
  title: "Projects",
  noun: "project",
  fields: [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "contract", label: "Contract", type: "reference", required: false, refKind: CONTRACT.kind },
    { name: "status", label: "Status", type: "select", required: true, options: PROJECT_STATUSES },
  ],
  my: {
    title: "ပရောဂျက်များ",
    noun: "ပရောဂျက်",
    fields: { name: "အမည်", contract: "စာချုပ်", status: "အခြေအနေ" },
    options: { Planned: "စီစဉ်ထားသည်", Active: "လုပ်ဆောင်နေသည်", "On hold": "ခေတ္တရပ်ထားသည်", Completed: "ပြီးစီးသည်" },
  },
};

export const CONTRACT_AND_PROJECT_KINDS: readonly RecordKind[] = [CONTRACT, PROJECT];
