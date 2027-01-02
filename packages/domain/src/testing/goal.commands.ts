import { type Command, CommandId, type GoalCommand, type GoalCommandOf, GoalId, LocalDate } from "@voila/types";

type Input<T extends GoalCommand["type"]> = Omit<GoalCommandOf<T>, keyof Command | "goalId">;

/** A command as a device would make it. For tests and stories. */
export const makeCommand = <T extends GoalCommand["type"]>(
  type: T,
  goalId: GoalId,
  input: Input<T>,
  issuedAt = new Date("2027-01-01T12:00:00Z"),
): GoalCommandOf<T> =>
  ({
    id: CommandId(crypto.randomUUID()),
    issuedAt: issuedAt.toISOString(),
    type,
    goalId,
    ...input,
  }) as unknown as GoalCommandOf<T>;

/** A new goal with everything left out that the test isn't about. */
export const createCommand = (input: Partial<Input<"goal.create">> = {}, goalId = GoalId(crypto.randomUUID())) =>
  makeCommand("goal.create", goalId, {
    title: "Swim 1 km",
    area: "health",
    why: "",
    targetOn: null,
    someday: false,
    countTo: null,
    steps: [],
    ...input,
  });

export const winCommand = (input: Partial<Input<"goal.logWin">> = {}, goalId = GoalId(crypto.randomUUID())) =>
  makeCommand("goal.logWin", goalId, {
    title: "Ran a 10K",
    area: "health",
    finishedOn: LocalDate("2026-03-08"),
    note: "",
    ...input,
  });
