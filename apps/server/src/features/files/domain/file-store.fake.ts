import type { FileId } from "@voila/types";
import type { FileStore } from "#features/files/domain/file-store.port";

export class FakeFileStore implements FileStore {
  private readonly files = new Map<FileId, ArrayBuffer>();

  async put(id: FileId, bytes: ArrayBuffer): Promise<void> {
    this.files.set(id, bytes);
  }

  async has(id: FileId): Promise<boolean> {
    return this.files.has(id);
  }

  async get(id: FileId): Promise<ArrayBuffer | null> {
    return this.files.get(id) ?? null;
  }

  async list(): Promise<FileId[]> {
    return [...this.files.keys()];
  }

  async remove(id: FileId): Promise<void> {
    this.files.delete(id);
  }
}
