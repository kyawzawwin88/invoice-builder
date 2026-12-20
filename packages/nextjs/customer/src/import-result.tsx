import { reportCsv, type ImportRow } from "./import";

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

/** What an import did: how many customers were created and which rows were skipped, with a report to download. */
export function ImportResult({ created, skipped }: Readonly<{ created: number; skipped: readonly ImportRow[] }>) {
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
