import { app } from "./entry";

describe("app entry", () => {
  it("identifies the small-business app", () => {
    expect(app.id).toBe("small-business");
    expect(app.port).toBe(3002);
  });
});
