import { FileRules, type FileType } from "@voila/domain";
import type { FileId } from "@voila/types";
import { inject } from "#di";
import { fileStoreToken } from "#features/files/domain";
import { BusinessLogicError, EntityNotFoundError } from "#shared/domain";

export const FilesService = {
  /** Comes before whatever will point to the file. If that never follows, the backup workflow clears it away. */
  upload: async (id: FileId, bytes: ArrayBuffer): Promise<void> => {
    if (!FileRules.typeOf(bytes)) throw new BusinessLogicError("That kind of file can't be used.");
    await inject(fileStoreToken).put(id, bytes);
  },

  open: async (id: FileId): Promise<{ bytes: ArrayBuffer; type: FileType }> => {
    const bytes = await inject(fileStoreToken).get(id);
    const type = bytes && FileRules.typeOf(bytes);
    if (!bytes || !type) throw new EntityNotFoundError("That file is gone.");
    return { bytes, type };
  },
} as const;
