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

  /** Reads one character inside quotes. Returns how many characters it used. */
  const readQuoted = (char: string, next: string | undefined): number => {
    if (char !== '"') {
      field += char;
      return 1;
    }
    if (next === '"') {
      field += '"';
      return 2;
    }
    quoted = false;
    return 1;
  };
  /** Reads one character outside quotes. Returns how many characters it used. */
  const readPlain = (char: string, next: string | undefined): number => {
    if (char === '"' && field === "") {
      quoted = true;
    } else if (char === ",") {
      endField();
    } else if (char === "\n" || char === "\r") {
      endRow();
      return char === "\r" && next === "\n" ? 2 : 1;
    } else {
      field += char;
    }
    return 1;
  };

  let i = 0;
  while (i < input.length && rows.length < maxRows) {
    i += (quoted ? readQuoted : readPlain)(input[i], input[i + 1]);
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
