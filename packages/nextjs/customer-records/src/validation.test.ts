import { CONTRACT, PROJECT, type RecordKind } from "./definition";
import { readValues, validateValues } from "./validation";

const contract = { title: "MSA", reference: "C-1", startDate: "2026-01-01", endDate: "", value: "1200.50" };
const project = { name: "Site", contract: "c1", status: "Active" };
const refs = { contract: ["c1"] };

describe("readValues", () => {
  it("trims text and reads missing or file fields as empty", () => {
    const data = new FormData();
    data.set("title", "  MSA ");
    data.set("reference", new File(["x"], "x.txt"));
    expect(readValues(CONTRACT, data)).toEqual({ title: "MSA", reference: "", startDate: "", endDate: "", value: "" });
  });
});

describe("validateValues", () => {
  it("accepts valid values, with the optional end date empty or set", () => {
    expect(validateValues(CONTRACT, contract, refs)).toEqual({ ok: true, values: contract });
    expect(validateValues(CONTRACT, { ...contract, endDate: "2026-01-01" }, refs).ok).toBe(true);
    expect(validateValues(PROJECT, { ...project, contract: "" }, refs).ok).toBe(true);
    expect(validateValues(PROJECT, project, refs).ok).toBe(true);
  });

  it.each([
    [{ title: "" }, "Title is required"],
    [{ title: "x".repeat(201) }, "Title must be at most 200 characters"],
    [{ startDate: "2026-02-30" }, "Start date must be a date"],
    [{ startDate: "01/02/2026" }, "Start date must be a date"],
    [{ endDate: "nope" }, "End date must be a date"],
    [{ endDate: "2025-12-31" }, "End date must not be before the start date"],
    [{ value: "12.345" }, "Value must be an amount such as 42.00"],
    [{ value: "-1" }, "Value must be an amount such as 42.00"],
  ])("refuses %j", (change, error) => {
    expect(validateValues(CONTRACT, { ...contract, ...change }, refs)).toEqual({ ok: false, error });
  });

  it("refuses a status outside the list and a contract that is not the customer's", () => {
    expect(validateValues(PROJECT, { ...project, status: "Done" }, refs)).toEqual({ ok: false, error: "Choose a status from the list" });
    expect(validateValues(PROJECT, { ...project, contract: "other" }, refs)).toEqual({ ok: false, error: "Choose one of this customer's contracts" });
    expect(validateValues(PROJECT, project, {})).toEqual({ ok: false, error: "Choose one of this customer's contracts" });
  });
});

describe("validateValues for a percentage", () => {
  const task: RecordKind = { kind: "task", title: "Tasks", noun: "task", fields: [{ name: "done", label: "Done", type: "percent", required: true }] };

  it.each(["0", "7", "33.33", "99.9", "100", "100.0", "100.00"])("accepts %s", (done) => {
    expect(validateValues(task, { done }, {})).toEqual({ ok: true, values: { done } });
  });

  it.each(["-1", "100.01", "101", "1000", "1.234", "1e2", ".5", "5.", "50%", "abc"])("refuses %s", (done) => {
    expect(validateValues(task, { done }, {})).toEqual({ ok: false, error: "Done must be from 0 to 100 with at most 2 decimals" });
  });
});
