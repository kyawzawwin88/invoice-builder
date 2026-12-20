import { limitMessage } from "./plan";

describe("limitMessage", () => {
  it("names the plan and limit and says upgrading raises it", () => {
    expect(limitMessage({ plan: "free", planLabel: "Free", limit: 25 })).toBe(
      "You have reached the active customer limit for the Free plan (25). Upgrade your plan to raise the limit.",
    );
  });
});
