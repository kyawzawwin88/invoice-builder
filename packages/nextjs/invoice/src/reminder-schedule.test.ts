import { reminderDayOf, reminderDueDays } from "./reminder-schedule";
import { REMINDER_SCHEDULES } from "./validation";

const due = new Date("2026-03-10T14:30:00.000Z");
const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("reminder day", () => {
  it.each([
    ["on-due", "2026-03-10"],
    ["after-3", "2026-03-13"],
    ["after-7", "2026-03-17"],
    ["after-14", "2026-03-24"],
  ])("schedules %s on %s", (schedule, expected) => {
    expect(reminderDayOf(schedule, due)).toEqual(day(expected));
  });

  it.each([
    ["after-3", "2026-04-29", "2026-05-02"],
    ["after-7", "2026-12-28", "2027-01-04"],
    ["after-3", "2028-02-27", "2028-03-01"],
    ["after-14", "2027-02-20", "2027-03-06"],
  ])("counts %s from %s across calendar boundaries", (schedule, from, expected) => {
    expect(reminderDayOf(schedule, day(from))).toEqual(day(expected));
  });

  it("ignores the time of day of the due date", () => {
    for (const time of ["00:00:00.000", "23:59:59.999"]) {
      expect(reminderDayOf("after-3", new Date(`2026-03-10T${time}Z`))).toEqual(day("2026-03-13"));
    }
  });

  it("schedules nothing without a preset that sends and a due date", () => {
    for (const schedule of ["none", "", null, undefined]) expect(reminderDayOf(schedule, due)).toBeNull();
    for (const dueDate of [null, undefined]) expect(reminderDayOf("on-due", dueDate)).toBeNull();
  });

  it("has a timing for every preset except none", () => {
    for (const schedule of REMINDER_SCHEDULES) {
      expect(reminderDayOf(schedule, due) === null).toBe(schedule === "none");
    }
  });
});

describe("due dates that are reminded today", () => {
  const now = new Date("2026-03-02T23:59:59.999Z");

  it("gives one UTC day per preset that sends, each mapping back to today", () => {
    const ranges = reminderDueDays(now);
    expect(ranges.map(({ schedule }) => schedule)).toEqual(REMINDER_SCHEDULES.filter((schedule) => schedule !== "none"));
    for (const { schedule, from, before } of ranges) {
      for (const dueDate of [from, new Date(before.getTime() - 1)]) {
        expect(reminderDayOf(schedule, dueDate)).toEqual(day("2026-03-02"));
      }
      expect(reminderDayOf(schedule, before)).not.toEqual(day("2026-03-02"));
    }
  });
});
