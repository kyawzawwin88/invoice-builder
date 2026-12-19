import { app } from "./entry";

describe("app entry", () => {
  it("identifies the recruitment app", () => {
    expect(app.id).toBe("recruitment");
    expect(app.port).toBe(3003);
  });
});
