import { PLACEMENT } from "./placement";

describe("PLACEMENT", () => {
  it("has the placement fields, with the end date optional and never before the start", () => {
    expect(PLACEMENT.fields.map(({ name }) => name)).toEqual(["candidateName", "role", "startDate", "endDate", "rate"]);
    const end = PLACEMENT.fields.find(({ name }) => name === "endDate");
    expect(end).toMatchObject({ required: false, notBefore: "startDate", type: "date" });
    expect(PLACEMENT.fields.filter(({ required }) => required)).toHaveLength(4);
  });
});
