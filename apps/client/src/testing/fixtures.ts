import { faker } from "@faker-js/faker";
import { AreaSchema, type Goal, LocalDate, type Passkey } from "@voila/types";
import { makeFinishedGoal, makeGoal, makePasskey, makeStep } from "#testing/factories";

const steps = (ticked: number, total: number) =>
  Array.from({ length: total }, (_, index) => makeStep({ done: index < ticked }));

/** In progress, with a target, a reason, and steps both done and not. */
export const IN_PROGRESS: Goal = makeGoal({
  area: "health",
  targetOn: LocalDate("2026-12-18"),
  why: faker.lorem.sentences(2),
  steps: steps(3, 5),
});

export const FINISHED: Goal = makeFinishedGoal({ area: "learning" });

/** An ordinary account: one of each area and more this year, two last year, three under way. */
export const GOALS: Goal[] = [
  ...AreaSchema.options.map((area) => makeFinishedGoal({ area })),
  FINISHED,
  makeFinishedGoal({ year: 2025 }),
  makeFinishedGoal({ year: 2025, note: "" }),
  IN_PROGRESS,
  makeGoal({ area: "money", steps: steps(4, 6) }),
  makeGoal({ area: "home" }),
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
