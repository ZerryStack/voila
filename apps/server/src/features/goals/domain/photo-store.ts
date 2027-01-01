import type { PhotoId } from "@voila/types";

/** Keeps the pictures. Which goal one belongs to is the repository's business. */
export interface PhotoStore {
  put(id: PhotoId, image: ArrayBuffer): Promise<void>;
  has(id: PhotoId): Promise<boolean>;
  get(id: PhotoId): Promise<ArrayBuffer | null>;
  list(): Promise<PhotoId[]>;
  remove(id: PhotoId): Promise<void>;
}
