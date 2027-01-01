import { PhotoId } from "@voila/types";

/** A photo's ID says when it was added, and then something nobody could guess. */
export const PhotoRules = {
  newId: (now: Date): PhotoId => PhotoId(`${now.getTime()}-${crypto.randomUUID()}`),

  addedAt: (id: PhotoId): Date => new Date(Number(id.slice(0, id.indexOf("-")))),
} as const;
