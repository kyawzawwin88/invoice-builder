import type { SkippedRow } from "./rows";

/** Moves focus to a heading that appears in place of the control just used, so it is announced. */
export const focusOnMount = (heading: HTMLHeadingElement | null) => heading?.focus();

function SkippedTable({ rows }: Readonly<{ rows: readonly SkippedRow[] }>) {
  return (
    <table className="ib-table">
      <caption className="ib-visually-hidden">Rows that were not imported</caption>
      <thead>
        <tr>
          <th scope="col">Row</th>
          <th scope="col">Reason</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ row, reasons }) => (
          <tr key={row}>
            <th scope="row" data-label="Row">{row}</th>
            <td data-label="Reason">{reasons.join("; ")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** What an import did: how many records were added and why each other row was not. */
export function ImportResult({ created, skipped }: Readonly<{ created: number; skipped: readonly SkippedRow[] }>) {
  return (
    <section aria-labelledby="import-result">
      <h2 id="import-result" ref={focusOnMount} tabIndex={-1}>
        {created} {created === 1 ? "record" : "records"} imported
      </h2>
      {skipped.length === 0 ? (
        <p>Every row was imported.</p>
      ) : (
        <>
          <p>
            {skipped.length} {skipped.length === 1 ? "row was" : "rows were"} not imported.
          </p>
          <SkippedTable rows={skipped} />
        </>
      )}
      <p>
        <a href="/payment-records">Go to the review queue</a>
      </p>
    </section>
  );
}
