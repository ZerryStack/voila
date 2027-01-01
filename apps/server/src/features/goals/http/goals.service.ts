import type {
  AddEntry,
  Backup,
  CreateGoal,
  EntryId,
  FinishGoal,
  Goal,
  GoalId,
  ImportResult,
  LogWin,
  PhotoId,
  PhotoSize,
  StepId,
  UpdateGoal,
} from "@voila/types";
import { inject } from "#di";
import { type GoalDraft, GoalEntity, goalRepoToken, PhotoEntity, photoStoreToken } from "#features/goals/domain";
import { write } from "#shared/database";
import { clockToken, EntityNotFoundError } from "#shared/domain";

const change = (id: GoalId, apply: (goal: Goal) => GoalDraft): Promise<Goal> =>
  write(async () => {
    const repo = inject(goalRepoToken);
    const goal = await repo.find(id);
    if (!goal) throw new EntityNotFoundError("That goal is gone.");
    return repo.save(id, apply(goal));
  });

const now = (): Date => inject(clockToken).now();

export const GoalsService = {
  list: (): Promise<Goal[]> => inject(goalRepoToken).list(),
  create: (input: CreateGoal): Promise<Goal> =>
    write(() => inject(goalRepoToken).insert(GoalEntity.create(input, now()))),
  logWin: (input: LogWin): Promise<Goal> => write(() => inject(goalRepoToken).insert(GoalEntity.logWin(input, now()))),
  update: (id: GoalId, input: UpdateGoal): Promise<Goal> => change(id, (goal) => GoalEntity.update(goal, input)),
  setStep: (id: GoalId, stepId: StepId, done: boolean): Promise<Goal> =>
    change(id, (goal) => GoalEntity.setStep(goal, stepId, done)),
  finish: (id: GoalId, input: FinishGoal): Promise<Goal> => change(id, (goal) => GoalEntity.finish(goal, input, now())),
  reopen: (id: GoalId): Promise<Goal> => change(id, (goal) => GoalEntity.reopen(goal)),
  setSomeday: (id: GoalId, someday: boolean): Promise<Goal> =>
    change(id, (goal) => GoalEntity.setSomeday(goal, someday)),
  count: (id: GoalId, by: number): Promise<Goal> => change(id, (goal) => GoalEntity.count(goal, by)),
  addEntry: (id: GoalId, input: AddEntry): Promise<Goal> =>
    change(id, (goal) => GoalEntity.addEntry(goal, input, now())),
  removeEntry: (id: GoalId, entryId: EntryId): Promise<Goal> =>
    change(id, (goal) => GoalEntity.removeEntry(goal, entryId)),

  /** Stored first. If the goal then refuses it, nothing points to it and the backup workflow clears it away. */
  addPhoto: async (id: GoalId, size: PhotoSize, image: ArrayBuffer): Promise<Goal> => {
    PhotoEntity.check(image);
    const photo = { ...size, id: PhotoEntity.newId(now()) };
    await inject(photoStoreToken).put(photo.id, image);
    return change(id, (goal) => GoalEntity.addPhoto(goal, photo));
  },
  /** The picture itself stays until no backup needs it. */
  removePhoto: (id: GoalId, photoId: PhotoId): Promise<Goal> =>
    change(id, (goal) => GoalEntity.removePhoto(goal, photoId)),
  photo: async (id: PhotoId): Promise<ArrayBuffer> => {
    const image = await inject(photoStoreToken).get(id);
    if (!image) throw new EntityNotFoundError("That photo is gone.");
    return image;
  },
  /** Puts back a picture from a download, before the goal it belongs to is imported. */
  restorePhoto: async (id: PhotoId, image: ArrayBuffer): Promise<void> => {
    PhotoEntity.check(image);
    await inject(photoStoreToken).put(id, image);
  },

  /** Adds the goals that aren't here. It never changes one that is, so importing twice is harmless. */
  importBackup: async (backup: Backup): Promise<ImportResult> => {
    const stored = new Set(await inject(photoStoreToken).list());
    return write(async () => {
      const repo = inject(goalRepoToken);
      const here = await repo.list();
      const known = new Set(here.map(({ createdAt }) => createdAt));
      const taken = new Set(here.flatMap(({ photos }) => photos.map(({ id }) => id)));
      const missing = backup.goals.filter(({ createdAt }) => !known.has(new Date(createdAt).toISOString()));
      for (const saved of missing) {
        await repo.insert(GoalEntity.restore(saved, (id) => stored.has(id) && !taken.has(id)));
      }
      return { added: missing.length, skipped: backup.goals.length - missing.length };
    });
  },

  remove: async (id: GoalId): Promise<void> => {
    const removed = await write(() => inject(goalRepoToken).remove(id));
    if (!removed) throw new EntityNotFoundError("That goal is already gone.");
  },
} as const;
