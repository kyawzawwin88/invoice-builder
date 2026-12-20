"use client";

import { useActionState } from "react";
import type { ImportState } from "./actions";
import { reportCsv, type ImportRow, type Mapping } from "./import";
import { FIELD_NAMES, LABELS } from "./validation";

interface ImportFormProps {
  action: (state: ImportState, formData: FormData) => Promise<ImportState>;
}

const STATUS_LABELS: Record<ImportRow["status"], string> = {
  valid: "Valid",
  invalid: "Invalid",
  duplicate: "Duplicate",
  limit: "Over limit",
};
const STATUS_TONES: Record<ImportRow["status"], string> = {
  valid: "success",
  invalid: "critical",
  duplicate: "warning",
  limit: "warning",
};

function Carried({ csv, mapping }: Readonly<{ csv: string; mapping: Mapping }>) {
  return (
    <>
      <input type="hidden" name="csv" value={csv} />
      {mapping.map((field, index) => (
        <input key={index} type="hidden" name={`map-${index}`} value={field} />
      ))}
    </>
  );
}

function RowsTable({ rows, caption }: Readonly<{ rows: readonly ImportRow[]; caption: string }>) {
  return (
    <table className="ib-table">
      <caption className="ib-visually-hidden">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Row</th>
          <th scope="col">Name</th>
          <th scope="col">Status</th>
          <th scope="col">Reason</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((item) => (
          <tr key={item.row}>
            <th scope="row" data-label="Row">{item.row}</th>
            <td data-label="Name">{item.name || "(no name)"}</td>
            <td data-label="Status">
              <span className={`ib-badge ib-badge--${STATUS_TONES[item.status]}`}>{STATUS_LABELS[item.status]}</span>
            </td>
            <td data-label="Reason">{item.reasons.join("; ")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Upload, column mapping, preview, and result of a customer CSV import, one step per screen. */
export function ImportForm({ action }: Readonly<ImportFormProps>) {
  const [state, formAction] = useActionState(action, undefined);

  if (state?.step === "done") {
    const { created, skipped } = state;
    return (
      <section aria-labelledby="import-result">
        <h2 id="import-result" tabIndex={-1}>
          {created} {created === 1 ? "customer" : "customers"} imported
        </h2>
        {skipped.length === 0 ? (
          <p>Every row was imported.</p>
        ) : (
          <>
            <p>
              {skipped.length} {skipped.length === 1 ? "row was" : "rows were"} not imported.{" "}
              <a
                href={`data:text/csv;charset=utf-8,${encodeURIComponent(reportCsv(skipped))}`}
                download="customer-import-errors.csv"
              >
                Download the error report (CSV)
              </a>
            </p>
            <RowsTable rows={skipped} caption="Rows that were not imported" />
          </>
        )}
        <p>
          <a href="/customers">Back to customers</a>
        </p>
      </section>
    );
  }

  if (state?.step === "preview") {
    const { csv, mapping, rows } = state;
    const count = (status: ImportRow["status"]) => rows.filter((item) => item.status === status).length;
    const valid = count("valid");
    return (
      <form action={formAction} noValidate>
        <Carried csv={csv} mapping={mapping} />
        <h2>Preview</h2>
        <p role="status">
          {valid} valid, {count("invalid")} invalid, {count("duplicate")} duplicate, {count("limit")} over the plan limit. Nothing
          is saved yet. Rows that are not valid are skipped.
        </p>
        <RowsTable rows={rows} caption="Import preview" />
        <p>
          <button type="submit" name="step" value="import" disabled={valid === 0}>
            Import {valid} {valid === 1 ? "customer" : "customers"}
          </button>{" "}
          <button type="submit" name="step" value="back">
            Change mapping
          </button>
        </p>
      </form>
    );
  }

  if (state?.step === "map") {
    const { csv, headers, mapping, error } = state;
    return (
      <form action={formAction} noValidate>
        <input type="hidden" name="csv" value={csv} />
        <h2>Map columns</h2>
        <p>Choose the customer field for each column of your file. Name, billing email, address line 1, and country are required.</p>
        {error ? <p role="alert">{error}</p> : null}
        {headers.map((header, index) => (
          <div key={index}>
            <label htmlFor={`map-${index}`}>{header || `Column ${index + 1}`}</label>
            <select id={`map-${index}`} name={`map-${index}`} defaultValue={mapping[index]}>
              <option value="">Ignore this column</option>
              {FIELD_NAMES.map((name) => (
                <option key={name} value={name}>
                  {LABELS[name]}
                </option>
              ))}
            </select>
          </div>
        ))}
        <p>
          <button type="submit" name="step" value="preview">
            Preview import
          </button>
        </p>
      </form>
    );
  }

  return (
    <form action={formAction} noValidate>
      <input type="hidden" name="step" value="upload" />
      <label htmlFor="import-file">CSV file</label>
      <input id="import-file" name="file" type="file" accept=".csv,text/csv" aria-describedby="import-help" />
      <p id="import-help">
        The first row must hold column names. Up to 1,000 customers and 500 KB. Rows that match an existing customer
        are skipped.
      </p>
      {state?.error ? <p role="alert">{state.error}</p> : null}
      <p>
        <button type="submit">Upload</button>
      </p>
    </form>
  );
}
