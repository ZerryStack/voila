import { getStore } from "@netlify/blobs";
import { type FileId, FileIdSchema } from "@voila/types";
import type { FileStore } from "#features/files/domain";

export class NetlifyBlobsFileStore implements FileStore {
  /** Strong, so a file can be opened the moment it has been added. */
  private get store() {
    // Called "photos" from when those were the only files. Renaming it would lose the ones already there.
    return getStore({ name: "photos", consistency: "strong" });
  }

  async put(id: FileId, bytes: ArrayBuffer): Promise<void> {
    await this.store.set(id, bytes);
  }

  async has(id: FileId): Promise<boolean> {
    return (await this.store.getMetadata(id)) !== null;
  }

  get(id: FileId): Promise<ArrayBuffer | null> {
    return this.store.get(id, { type: "arrayBuffer" });
  }

  async list(): Promise<FileId[]> {
    const { blobs } = await this.store.list();
    return blobs.map(({ key }) => FileIdSchema.parse(key));
  }

  async remove(id: FileId): Promise<void> {
    await this.store.delete(id);
  }
}
