import { FileRules } from "@voila/domain";
import type { FileId } from "@voila/types";
import { subDays } from "date-fns";

export const FileEntity = {
  /**
   * The ones nothing points to any more. A new one is left alone for a day, because a file is stored a moment before
   * anything can point to it.
   */
  unused: (stored: readonly FileId[], used: ReadonlySet<FileId>, now: Date): FileId[] => {
    const yesterday = subDays(now, 1);
    return stored.filter((id) => !used.has(id) && FileRules.addedAt(id) < yesterday);
  },
} as const;
