import { RECORD_KINDS } from "./record-kinds";
import { TIMESHEET, TIMESHEET_SELECTION } from "./timesheet";

const field = (name: string) => TIMESHEET.fields.find((candidate) => candidate.name === name);

describe("TIMESHEET", () => {
  it("is kept on customers, titled by a required text field and never approved by default", () => {
    expect(RECORD_KINDS.map(({ kind }) => kind)).toEqual(["placement", "timesheet"]);
    expect(TIMESHEET.fields[0]).toMatchObject({ name: "name", type: "text", required: true });
    expect(field("placement")).toMatchObject({ type: "reference", refKind: "placement", required: true });
    expect(field("periodEnd")).toMatchObject({ notBefore: "periodStart" });
    expect(field("status")).toMatchObject({ options: ["Pending", "Approved"] });
  });

  it("offers approved timesheets with their period and hours", () => {
    expect(TIMESHEET_SELECTION).toMatchObject({ kind: "timesheet", match: { field: "status", value: "Approved" } });
    const values = { name: "Week 1", periodStart: "2026-12-01", periodEnd: "2026-12-07", hours: "37.50" };
    expect(TIMESHEET_SELECTION.describe(values)).toEqual({ label: "Week 1", detail: "2026-12-01 to 2026-12-07 · 37.50 hours" });
  });
});

describe("TIMESHEET_SELECTION lines", () => {
  const lines = TIMESHEET_SELECTION.lines!;
  const values = { placement: "p1", periodStart: "2026-12-01", periodEnd: "2026-12-07", hours: "37.50" };
  const placement = { candidateName: "Ada", role: "Nurse", rate: "42.50" };

  it("bills the hours at the placement's rate and names the candidate, role and period", () => {
    expect(lines).toMatchObject({ refField: "placement", refKind: "placement" });
    expect(lines.line(values, placement)).toEqual({
      description: "Ada, Nurse: 2026-12-01 to 2026-12-07",
      quantity: "37.50",
      unitPrice: "42.50",
    });
  });

  it("gives no line without a placement or a rate above zero", () => {
    expect(lines.line(values, undefined)).toEqual({ problem: "its placement is missing" });
    for (const rate of ["0", "", "abc", "-1"]) {
      expect(lines.line(values, { ...placement, rate })).toEqual({ problem: lines.rejectedText.unitPrice });
    }
  });
});

describe("TIMESHEET_SELECTION billing words", () => {
  const { billed, repeated } = TIMESHEET_SELECTION.lines!.billingText!;

  it("names the invoice or line and says what to do", () => {
    expect(billed("INV-0001")).toMatchObject({ en: "This timesheet is already billed on invoice INV-0001. Delete this line to issue." });
    expect(billed("INV-0001")).toMatchObject({ my: expect.stringContaining("INV-0001 တွင်") });
    expect(billed(undefined)).toMatchObject({ en: "This timesheet is already billed on another invoice. Delete this line to issue." });
    expect(repeated(2)).toMatchObject({
      en: "This timesheet is already on line item 2. Delete one of the two lines to issue.",
      my: expect.stringContaining("စာကြောင်း 2"),
    });
  });
});
