import { app } from "./entry";

describe("app entry", () => {
  it("identifies the cross-border app", () => {
    expect(app.id).toBe("cross-border");
    expect(app.port).toBe(3006);
  });
});
