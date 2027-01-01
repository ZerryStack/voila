import { FileRules, RuleError } from "@voila/domain";
import {
  CommandId,
  EntryId,
  type FileId,
  type Goal,
  type GoalCommand,
  type GoalCommandOf,
  GoalCommandSchema,
  GoalId,
  type LocalDate,
  StepId,
} from "@voila/types";
import { PendingFiles } from "#features/files";
import { shrinkPhoto } from "#features/goals/application/shrink-photo";
import { goalsCollection } from "#features/goals/data";
import { GoalEdit, type GoalInput } from "#features/goals/domain";
import { strings } from "#features/goals/language";
import { Clock } from "#shared/lib";
import { CommandQueue } from "#shared/sync";
import { attempt } from "#shared/toast";

type Input<T extends GoalCommand["type"]> = Omit<GoalCommandOf<T>, "id" | "issuedAt" | "type" | "goalId">;

const uuid = () => crypto.randomUUID();

/**
 * Submits a command and returns the goal as it now looks, or the last it looked when it was deleted. The server hears
 * about it when it can. Mistakes in what was typed are caught here, by the same schema the server uses.
 */
const submit = async <T extends GoalCommand["type"]>(type: T, goalId: GoalId, input: Input<T>): Promise<Goal> => {
  await goalsCollection.preload();
  const command = GoalCommandSchema.safeParse({
    ...input,
    id: CommandId(uuid()),
    issuedAt: Clock.now().toISOString(),
    type,
    goalId,
  });
  if (!command.success) throw new RuleError(command.error.issues[0]?.message ?? strings.t("invalid"));
  const before = goalsCollection.get(goalId);
  await CommandQueue.submit(command.data);
  const goal = goalsCollection.get(goalId) ?? before;
  if (!goal) throw new Error("The goal didn't appear.");
  return goal;
};

/** What I can do with a goal. Each says so itself when it can't be done, and returns null. */
export const GoalCommands = {
  create: ({ steps, ...input }: GoalInput & { someday: boolean }) =>
    attempt(() =>
      submit("goal.create", GoalId(uuid()), {
        ...input,
        steps: steps.map(({ text }) => ({ id: StepId(uuid()), text })),
      }),
    ),
  logWin: (input: Input<"goal.logWin">) => attempt(() => submit("goal.logWin", GoalId(uuid()), input)),
  update: (goal: Goal, input: GoalInput) =>
    attempt(async () => {
      const edit = GoalEdit.between(goal, input, () => StepId(uuid()));
      return edit ? submit("goal.edit", goal.id, edit) : goal;
    }),
  finish: (id: GoalId, input: Input<"goal.finish">) => attempt(() => submit("goal.finish", id, input)),
  reopen: (id: GoalId) => attempt(() => submit("goal.reopen", id, {})),
  setSomeday: (id: GoalId, someday: boolean) => attempt(() => submit("goal.setSomeday", id, { someday })),
  remove: (id: GoalId) => attempt(() => submit("goal.delete", id, {})),

  setStep: (id: GoalId, stepId: StepId, done: boolean) => attempt(() => submit("step.setDone", id, { stepId, done })),
  count: (id: GoalId, by: 1 | -1) => attempt(() => submit("goal.count", id, { by })),

  addEntry: (id: GoalId, input: { writtenOn: LocalDate; text: string }) =>
    attempt(() => submit("entry.add", id, { entryId: EntryId(uuid()), ...input })),
  removeEntry: (id: GoalId, entryId: EntryId) => attempt(() => submit("entry.remove", id, { entryId })),

  /** The picture is kept on this device until the server has it. */
  addPhoto: (id: GoalId, file: Blob) =>
    attempt(async () => {
      const { image, size } = await shrinkPhoto(file);
      const photo = { ...size, id: FileRules.newId(Clock.now()) };
      await PendingFiles.keep(photo.id, image);
      return submit("photo.add", id, { photo });
    }, strings.t("photos.unreadable")),
  removePhoto: (id: GoalId, photoId: FileId) => attempt(() => submit("photo.remove", id, { photoId })),
} as const;
