/**
 * RFC 4180 reader: quoted fields, doubled quotes, commas and line breaks inside quotes, CRLF or LF,
 * and a leading byte order mark. Blank lines are dropped. Returns null when a quote is never closed.
 * Reading stops after `maxRows` rows, so a caller that needs only the header never scans the rest.
 */
export function parseCsv(text: string, maxRows = Infinity): string[][] | null {
  const input = text.startsWith("\uFEFF") ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  const endField = () => {
    row.push(field);
    field = "";
  };
  const endRow = () => {
    endField();
    if (row.length > 1 || row[0] !== "") {
      rows.push(row);
    }
    row = [];
  };

  for (let i = 0; i < input.length && rows.length < maxRows; i++) {
    const char = input[i];
    if (quoted) {
      if (char !== '"') {
        field += char;
      } else if (input[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = false;
      }
    } else if (char === '"' && field === "") {
      quoted = true;
    } else if (char === ",") {
      endField();
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[i + 1] === "\n") {
        i++;
      }
      endRow();
    } else {
      field += char;
    }
  }
  if (quoted) {
    return null;
  }
  if (field !== "" || row.length > 0) {
    endRow();
  }
  return rows;
}

/** One CSV field, quoted when it holds a comma, quote, or line break. */
export function csvField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}
