import { type Backup, BackupSchema, type Goal, type LocalDate, type PhotoId, PhotoIdSchema } from "@voila/types";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

export type Photos = Map<PhotoId, Uint8Array<ArrayBuffer>>;

const GOALS = "goals.json";
const PHOTO = /^photos\/(.+)\.jpg$/;

/** The file wasn't one of ours. */
export class NotABackup extends Error {}

const read = (bytes: Uint8Array): Backup => {
  try {
    return BackupSchema.parse(JSON.parse(strFromU8(bytes)));
  } catch {
    throw new NotABackup();
  }
};

/** A zip with goals.json and a folder of photos, so it is still useful if Voilà is ever gone. */
export const BackupFile = {
  make: (goals: readonly Goal[], savedOn: LocalDate): Backup => BackupSchema.parse({ app: "voila", savedOn, goals }),

  pack: (backup: Backup, photos: Photos): Uint8Array<ArrayBuffer> => {
    const files = [...photos].map(([id, image]) => [`photos/${id}.jpg`, image] as const);
    // Photos are already as small as they get.
    return zipSync({ [GOALS]: strToU8(JSON.stringify(backup, null, 2)), ...Object.fromEntries(files) }, { level: 0 });
  },

  /** Also reads the plain JSON that downloads used to be. */
  unpack: (bytes: Uint8Array): { backup: Backup; photos: Photos } => {
    const zipped = bytes[0] === 0x50 && bytes[1] === 0x4b;
    if (!zipped) return { backup: read(bytes), photos: new Map() };
    let files: Record<string, Uint8Array<ArrayBuffer>>;
    try {
      files = unzipSync(bytes);
    } catch {
      throw new NotABackup();
    }
    const goals = files[GOALS];
    if (!goals) throw new NotABackup();
    const photos: Photos = new Map();
    for (const [name, image] of Object.entries(files)) {
      const id = PhotoIdSchema.safeParse(PHOTO.exec(name)?.[1]);
      if (id.success) photos.set(id.data, image);
    }
    return { backup: read(goals), photos };
  },

  /** The photos worth sending: the ones on goals that aren't here. */
  photosToSend: (backup: Backup, here: readonly Goal[]): PhotoId[] => {
    const known = new Set(here.map(({ createdAt }) => createdAt));
    return backup.goals
      .filter(({ createdAt }) => !known.has(createdAt))
      .flatMap(({ photos }) => photos.map(({ id }) => id));
  },
} as const;
