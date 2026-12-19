import { app } from "./entry";

describe("app entry", () => {
  it("identifies the b2b-services app", () => {
    expect(app.id).toBe("b2b-services");
    expect(app.port).toBe(3004);
  });
});
