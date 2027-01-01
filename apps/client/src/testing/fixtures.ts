import { faker } from "@faker-js/faker";
import { AreaSchema, type Goal, LocalDate, type Passkey } from "@voila/types";
import { eachDayOfInterval, format } from "date-fns";
import { makeEntry, makeFinishedGoal, makeGoal, makePasskey, makePhoto, makeStep } from "#testing/factories";

const steps = (ticked: number, total: number) =>
  Array.from({ length: total }, (_, index) => makeStep({ done: index < ticked }));

/** In progress, with a target, a reason, and steps both done and not. */
export const IN_PROGRESS: Goal = makeGoal({
  area: "health",
  targetOn: LocalDate("2026-12-18"),
  why: faker.lorem.sentences(2),
  steps: steps(3, 5),
  entries: [
    makeEntry({ writtenOn: LocalDate("2026-11-02") }),
    makeEntry({ writtenOn: LocalDate("2026-11-29") }),
    makeEntry({ writtenOn: LocalDate("2026-12-08") }),
  ],
});

/** Reached by counting. */
export const COUNTED: Goal = makeGoal({
  title: "Read 12 books",
  area: "learning",
  targetOn: LocalDate("2026-12-31"),
  counter: { done: 10, target: 12 },
});

export const SOMEDAY: Goal = makeGoal({ area: "life", someday: true, why: faker.lorem.sentence() });

export const FINISHED: Goal = makeFinishedGoal({
  area: "learning",
  photos: [makePhoto({ width: 1600, height: 1200 })],
});

/** Finished a year ago today. */
export const MEMORY: Goal = makeFinishedGoal({
  area: "home",
  finishedOn: LocalDate("2025-12-12"),
  photos: [makePhoto(), makePhoto(), makePhoto()],
});

/** An ordinary account: one of each area and more this year, two last year and one a year ago today, some under way and two for someday. */
export const GOALS: Goal[] = [
  ...AreaSchema.options.map((area, index) => makeFinishedGoal({ area, photos: index % 2 ? [makePhoto()] : [] })),
  FINISHED,
  makeFinishedGoal({ year: 2025 }),
  makeFinishedGoal({ year: 2025, note: "" }),
  MEMORY,
  IN_PROGRESS,
  COUNTED,
  makeGoal({ area: "money", steps: steps(4, 6) }),
  makeGoal({ area: "home" }),
  SOMEDAY,
  makeGoal({ area: "work", someday: true }),
];

/** More than the pile can hold, with names that don't fit on a stone. */
export const BUSY_YEAR: Goal[] = [
  ...faker.helpers.multiple(() => makeFinishedGoal(), { count: 27 }),
  ...faker.helpers.multiple(() => makeFinishedGoal({ title: faker.lorem.sentence(14).slice(0, 120) }), { count: 3 }),
];

export const PASSKEYS: Passkey[] = [
  makePasskey({ label: "iPhone" }),
  makePasskey({ label: "Backup passkey", lastUsedAt: null }),
];

/** Thirty days of backups, newest first. */
export const BACKUP_DAYS: LocalDate[] = eachDayOfInterval({
  start: new Date(2026, 10, 13),
  end: new Date(2026, 11, 12),
})
  .map((date) => LocalDate(format(date, "yyyy-MM-dd")))
  .reverse();
