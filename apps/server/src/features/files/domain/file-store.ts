import type { FileId } from "@voila/types";

/** Keeps uploaded files. It doesn't know what they are for: whoever uses one keeps its ID. */
export interface FileStore {
  put(id: FileId, bytes: ArrayBuffer): Promise<void>;
  has(id: FileId): Promise<boolean>;
  get(id: FileId): Promise<ArrayBuffer | null>;
  list(): Promise<FileId[]>;
  remove(id: FileId): Promise<void>;
}
