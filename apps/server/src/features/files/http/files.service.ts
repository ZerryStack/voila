import { FileRules, type FileType } from "@voila/domain";
import type { FileId } from "@voila/types";
import { inject } from "#di";
import { fileStoreToken } from "#features/files/domain";
import { BusinessLogicError, EntityNotFoundError } from "#shared/domain";

const fileStore = () => inject(fileStoreToken);

export const FilesService = {
  /** Comes before whatever will point to the file. If that never follows, the backup workflow clears it away. */
  upload: async (id: FileId, bytes: ArrayBuffer): Promise<void> => {
    const type = FileRules.typeOf(bytes);
    if (!type) throw new BusinessLogicError("That kind of file can't be used.");
    await fileStore().put(id, bytes);
  },

  open: async (id: FileId): Promise<{ bytes: ArrayBuffer; type: FileType }> => {
    const bytes = await fileStore().get(id);
    const type = bytes && FileRules.typeOf(bytes);
    const canOpen = bytes !== null && type !== null;
    if (!canOpen) throw new EntityNotFoundError("That file is gone.");
    return { bytes, type };
  },
} as const;
