import { expect, test } from "bun:test";
import { type Goal, GoalId, LocalDate } from "@voila/types";
import { ReminderEntity } from "#features/reminders/domain/reminder.entity";

const today = LocalDate("2027-03-10");
const goal = (title: string, targetOn: string, over: Partial<Goal> = {}): Goal => ({
  id: GoalId("1"),
  title,
  area: "health",
  why: "",
  targetOn: LocalDate(targetOn),
  finishedOn: null,
  note: "",
  someday: false,
  counter: null,
  steps: [],
  entries: [],
  photos: [],
  createdAt: "2027-01-01T00:00:00.000Z",
  ...over,
});

test.each([
  ["2027-03-17", "A week to go."],
  ["2027-03-11", "Due tomorrow."],
  ["2027-03-10", "Due today."],
])("a goal due on %s is mentioned", (day, body) => {
  expect(ReminderEntity.message([goal("Swim", day)], today)).toEqual({ title: "Swim", body, url: "/goals/1" });
});

test("other days, finished goals and someday goals are left alone", () => {
  const quiet = [
    goal("In three days", "2027-03-13"),
    goal("Late", "2027-03-09"),
    goal("Done", "2027-03-10", { finishedOn: today }),
    goal("Someday", "2027-03-10", { someday: true }),
  ];
  expect(ReminderEntity.message(quiet, today)).toBeNull();
});

test("several share one message, the soonest first", () => {
  const message = ReminderEntity.message([goal("Run", "2027-03-17"), goal("Swim", "2027-03-10")], today);
  expect(message).toEqual({ title: "2 goals are coming up", body: "Swim: due today\nRun: a week to go", url: "/" });
});

test("today is the day where the person is", () => {
  const moment = new Date("2027-03-10T02:00:00Z");
  expect(ReminderEntity.today(moment, "America/Chicago")).toBe(LocalDate("2027-03-09"));
  expect(ReminderEntity.today(moment, "Europe/Paris")).toBe(today);
});
