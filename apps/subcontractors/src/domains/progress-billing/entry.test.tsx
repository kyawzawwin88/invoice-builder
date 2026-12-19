import { app } from "./entry";

describe("app entry", () => {
  it("identifies the subcontractors app", () => {
    expect(app.id).toBe("subcontractors");
    expect(app.port).toBe(3005);
  });
});
