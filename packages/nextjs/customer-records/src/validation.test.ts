import { CONTRACT, PROJECT } from "./definition";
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
