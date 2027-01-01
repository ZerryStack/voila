import { getStore } from "@netlify/blobs";
import { type PhotoId, PhotoIdSchema } from "@voila/types";
import type { PhotoStore } from "#features/goals/domain";

export class NetlifyBlobsPhotoStore implements PhotoStore {
  /** Strong, so a photo can be seen the moment it has been added. */
  private get store() {
    return getStore({ name: "photos", consistency: "strong" });
  }

  async put(id: PhotoId, image: ArrayBuffer): Promise<void> {
    await this.store.set(id, image);
  }

  async has(id: PhotoId): Promise<boolean> {
    return (await this.store.getMetadata(id)) !== null;
  }

  get(id: PhotoId): Promise<ArrayBuffer | null> {
    return this.store.get(id, { type: "arrayBuffer" });
  }

  async list(): Promise<PhotoId[]> {
    const { blobs } = await this.store.list();
    return blobs.map(({ key }) => PhotoIdSchema.parse(key));
  }

  async remove(id: PhotoId): Promise<void> {
    await this.store.delete(id);
  }
}
