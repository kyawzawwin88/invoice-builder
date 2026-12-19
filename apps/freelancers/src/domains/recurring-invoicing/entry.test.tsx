import { app } from "./entry";

describe("app entry", () => {
  it("identifies the freelancers app", () => {
    expect(app.id).toBe("freelancers");
    expect(app.port).toBe(3001);
  });
});
