import { formatDate } from "./format";

const date = new Date("2026-03-05T23:30:00Z");

describe("formatDate", () => {
  it("formats English exactly as the pages did before", () => {
    expect(formatDate(date, "en")).toBe(date.toLocaleDateString("en", { dateStyle: "medium", timeZone: "UTC" }));
    const options = { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" } as const;
    expect(formatDate(date, "en", options)).toBe(date.toLocaleString("en", options));
  });

  it("writes Burmese month names with Latin digits", () => {
    const text = formatDate(date, "my");
    expect(text).toMatch(/[\u1000-\u109f]/);
    expect(text).toContain("2026");
    expect(text).not.toMatch(/[\u1040-\u1049]/);
  });

  it("keeps the day in UTC unless a time zone is given", () => {
    expect(formatDate(date, "en")).toBe("Mar 5, 2026");
    expect(formatDate(date, "en", { dateStyle: "medium", timeZone: "Asia/Yangon" })).toBe("Mar 6, 2026");
  });
});
