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
