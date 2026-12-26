import { CONTRACT, PROJECT, type RecordKind } from "./definition";
import { readValues, validateValues } from "./validation";

const contract = { title: "MSA", reference: "C-1", startDate: "2026-01-01", endDate: "", value: "1200.50" };
const project = { name: "Site", contract: "c1", status: "Active" };
const refs = { contract: ["c1"] };

describe("the refusal's key", () => {
  it("comes with the English of it", () => {
    expect(validateValues(CONTRACT, { title: "", reference: "", startDate: "", endDate: "", value: "" }, {})).toEqual({
      ok: false,
      error: "Title is required",
      problem: { key: "required", values: { field: "Title" } },
    });
  });
});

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
    [{ title: "" }, { key: "required", values: { field: "Title" } }],
    [{ title: "x".repeat(201) }, { key: "tooLong", values: { field: "Title", max: 200 } }],
    [{ startDate: "2026-02-30" }, { key: "date", values: { field: "Start date" } }],
    [{ startDate: "01/02/2026" }, { key: "date", values: { field: "Start date" } }],
    [{ endDate: "nope" }, { key: "date", values: { field: "End date" } }],
    [{ endDate: "2025-12-31" }, { key: "beforeStart", values: { field: "End date" } }],
    [{ value: "12.345" }, { key: "amount", values: { field: "Value" } }],
    [{ value: "-1" }, { key: "amount", values: { field: "Value" } }],
  ])("refuses %j", (change, problem) => {
    expect(validateValues(CONTRACT, { ...contract, ...change }, refs)).toMatchObject({ ok: false, problem });
  });

  it("refuses a status outside the list and a contract that is not the customer's", () => {
    expect(validateValues(PROJECT, { ...project, status: "Done" }, refs)).toMatchObject({ ok: false, problem: { key: "choose", values: { field: "status" } } });
    expect(validateValues(PROJECT, { ...project, contract: "other" }, refs)).toMatchObject({ ok: false, problem: { key: "reference", values: { field: "contract" } } });
    expect(validateValues(PROJECT, project, {})).toMatchObject({ ok: false, problem: { key: "reference", values: { field: "contract" } } });
  });
});

describe("validateValues for a percentage", () => {
  const task: RecordKind = { kind: "task", title: "Tasks", noun: "task", fields: [{ name: "done", label: "Done", type: "percent", required: true }] };

  it.each(["0", "7", "33.33", "99.9", "100", "100.0", "100.00"])("accepts %s", (done) => {
    expect(validateValues(task, { done }, {})).toEqual({ ok: true, values: { done } });
  });

  it.each(["-1", "100.01", "101", "1000", "1.234", "1e2", ".5", "5.", "50%", "abc"])("refuses %s", (done) => {
    expect(validateValues(task, { done }, {})).toMatchObject({ ok: false, problem: { key: "percent", values: { field: "Done" } } });
  });
});
