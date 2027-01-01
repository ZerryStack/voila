import type { PhotoId } from "@voila/types";
import type { PhotoStore } from "#features/goals/domain/photo-store";

export class FakePhotoStore implements PhotoStore {
  private readonly images = new Map<PhotoId, ArrayBuffer>();

  async put(id: PhotoId, image: ArrayBuffer): Promise<void> {
    this.images.set(id, image);
  }

  async has(id: PhotoId): Promise<boolean> {
    return this.images.has(id);
  }

  async get(id: PhotoId): Promise<ArrayBuffer | null> {
    return this.images.get(id) ?? null;
  }

  async list(): Promise<PhotoId[]> {
    return [...this.images.keys()];
  }

  async remove(id: PhotoId): Promise<void> {
    this.images.delete(id);
  }
}
