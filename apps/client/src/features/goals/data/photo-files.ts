import { PhotoId } from "@voila/types";
import { Memory, request } from "#shared/api";
import { Vault } from "#shared/vault";

const PHOTO = "photo/";
const JPEG = { type: "image/jpeg" };

/** Photos taken on this page, or still waiting to be sent, by an address only this page can open. */
const addresses = new Map<PhotoId, string>();

const show = (id: PhotoId, image: Blob): void => void addresses.set(id, URL.createObjectURL(image));

/** Photos that were added here and may not have reached the server yet. */
export const PhotoFiles = {
  /** Undefined for a photo that has to come from the server. */
  address: (id: PhotoId): string | undefined => addresses.get(id),

  keep: async (id: PhotoId, image: Blob): Promise<void> => {
    await Vault.set(PHOTO + id, new Uint8Array(await image.arrayBuffer()));
    show(id, image);
  },

  /** The picture, if it is still waiting here. */
  read: (id: PhotoId): Promise<Uint8Array<ArrayBuffer> | null> => Vault.get(PHOTO + id),

  /** Sends the picture, then lets go of the stored copy. Sending it twice does no harm. */
  send: async (id: PhotoId): Promise<void> => {
    const image = await PhotoFiles.read(id);
    if (image) await request("PUT", `/photos/${id}`, new Blob([image], JPEG));
  },

  /** Called once the goal has the photo, when the server is the one that keeps it. */
  sent: (id: PhotoId): Promise<void> => Vault.delete(PHOTO + id),

  /** After a restart, so waiting photos can be seen again. */
  load: async (): Promise<void> => {
    for (const name of await Vault.names(PHOTO)) {
      const id = PhotoId(name.slice(PHOTO.length));
      const image = await PhotoFiles.read(id);
      if (image && !addresses.has(id)) show(id, new Blob([image], JPEG));
    }
  },
} as const;

Memory.onForget(() => {
  for (const address of addresses.values()) URL.revokeObjectURL(address);
  addresses.clear();
});
