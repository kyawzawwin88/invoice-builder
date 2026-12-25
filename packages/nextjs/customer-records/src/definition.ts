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

/** A kind of record kept on a customer, such as a placement or a contract. */
export interface RecordKind {
  kind: string;
  title: string;
  /** Singular noun for buttons, such as "placement". */
  noun: string;
  fields: readonly FieldDef[];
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
};

export const CONTRACT_AND_PROJECT_KINDS: readonly RecordKind[] = [CONTRACT, PROJECT];
