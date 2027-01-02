import { type DBSchema, type IDBPDatabase, openDB } from "idb";

type Bytes = Uint8Array<ArrayBuffer>;

interface Files extends DBSchema {
  items: { key: string; value: Bytes };
}

/** Before this, everything was encrypted with a key from the passkey. It can't be read any more, so it goes. */
const OLD = "voila";

let database: Promise<IDBPDatabase<Files> | null> | null = null;
let kept = true;
/** Stands in where the browser won't store anything. It lasts as long as the page does. */
const memory = new Map<string, Bytes>();

const open = async (): Promise<IDBPDatabase<Files> | null> => {
  try {
    indexedDB.deleteDatabase(OLD);
    const db = await openDB<Files>("voila-device", 1, { upgrade: (fresh) => void fresh.createObjectStore("items") });
    void navigator.storage?.persist?.();
    return db;
  } catch {
    kept = false;
    return null;
  }
};

const files = (): Promise<IDBPDatabase<Files> | null> => {
  database ??= open();
  return database;
};

/**
 * What Voilà keeps on this device: the goals, and work that hasn't been sent yet. It is plain, like anything else a site
 * stores. The device's own lock is what protects it.
 */
export const DeviceStore = {
  /** False where the browser won't store anything, and what is here lasts only as long as the page. */
  isKept: (): boolean => kept,

  get: async (name: string): Promise<Bytes | null> => {
    const db = await files();
    return (db ? await db.get("items", name) : memory.get(name)) ?? null;
  },

  set: async (name: string, data: Bytes): Promise<void> => {
    const db = await files();
    if (db) await db.put("items", data, name);
    else memory.set(name, data);
  },

  delete: async (name: string): Promise<void> => {
    const db = await files();
    if (db) await db.delete("items", name);
    else memory.delete(name);
  },

  /** The names of everything that starts with `prefix`. */
  names: async (prefix: string): Promise<string[]> => {
    const db = await files();
    if (db) return db.getAllKeys("items", IDBKeyRange.bound(prefix, `${prefix}\uffff`));
    return [...memory.keys()].filter((name) => name.startsWith(prefix));
  },

  /** Deletes everything. Each story starts with nothing. */
  wipe: async (): Promise<void> => {
    memory.clear();
    await (await files())?.clear("items");
  },
} as const;

/** The same, for things that are text. */
export const DeviceText = {
  get: async (name: string): Promise<string | null> => {
    const data = await DeviceStore.get(name);
    return data && new TextDecoder().decode(data);
  },
  set: (name: string, text: string): Promise<void> => DeviceStore.set(name, new TextEncoder().encode(text)),
} as const;
