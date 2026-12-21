import { newestFirst } from "./list";

describe("newestFirst", () => {
  it("orders later dates before earlier ones and ties as equal", () => {
    const early = { date: new Date("2026-01-01T00:00:00Z") };
    const late = { date: new Date("2026-02-01T00:00:00Z") };
    expect([early, late].sort(newestFirst)).toEqual([late, early]);
    expect(newestFirst(early, { ...early })).toBe(0);
  });
});
