import { FileRules } from "@voila/domain";
import { FileId } from "@voila/types";
import { FileAddress } from "#features/files/domain";
import { Memory, request } from "#shared/api";
import { DeviceStore } from "#shared/device-store";

/** From when photos were the only files. Changing it would lose the ones still waiting on a device. */
const PREFIX = "photo/";

/** Files added on this page, or still waiting to be sent, by an address only this page can open. */
const addresses = new Map<FileId, string>();

const show = (id: FileId, file: Blob): void => void addresses.set(id, URL.createObjectURL(file));

const blob = (bytes: Uint8Array<ArrayBuffer>): Blob => new Blob([bytes], { type: FileRules.typeOf(bytes) ?? "" });

/** Files that were added here and may not have reached the server yet. */
export const PendingFiles = {
  /** Where to open a file: here while it waits, and from the server after that. */
  address: (id: FileId): string => addresses.get(id) ?? FileAddress.of(id),

  keep: async (id: FileId, file: Blob): Promise<void> => {
    await DeviceStore.set(PREFIX + id, new Uint8Array(await file.arrayBuffer()));
    show(id, file);
  },

  /** The file, if it is still waiting here. */
  read: (id: FileId): Promise<Uint8Array<ArrayBuffer> | null> => DeviceStore.get(PREFIX + id),

  /** Sends the file, then lets go of the stored copy. Sending it twice does no harm. */
  send: async (id: FileId): Promise<void> => {
    const bytes = await PendingFiles.read(id);
    if (bytes) await request("PUT", FileAddress.path(id), blob(bytes));
  },

  /** Called once something on the server points to it, which is when the server keeps it. */
  sent: (id: FileId): Promise<void> => DeviceStore.delete(PREFIX + id),

  /** After a restart, so waiting files can be opened again. */
  load: async (): Promise<void> => {
    for (const name of await DeviceStore.names(PREFIX)) {
      const id = FileId(name.slice(PREFIX.length));
      const bytes = await PendingFiles.read(id);
      const isNew = bytes !== null && !addresses.has(id);
      if (isNew) show(id, blob(bytes));
    }
  },
} as const;

Memory.onForget(() => {
  for (const address of addresses.values()) URL.revokeObjectURL(address);
  addresses.clear();
});
