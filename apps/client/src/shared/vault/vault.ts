import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import { Clock } from "#shared/lib";

interface Files extends DBSchema {
  /** One for each passkey that has opened Voilà on this device. It says that there is something, and nothing about it. */
  vaults: { key: string; value: { credentialId: string; lockMs: number; check: Sealed } };
  /** The key in use. The browser keeps it in a form that no script can read out, and it is deleted on locking. */
  open: { key: "now"; value: { credentialId: string; key: CryptoKey; locksAt: number } };
  items: { key: string; value: Sealed };
}

interface Sealed {
  iv: Uint8Array<ArrayBuffer>;
  data: ArrayBuffer;
}

interface OpenVault {
  credentialId: string;
  key: CryptoKey;
  locksAt: number;
}

/** The passkey didn't bring the key that this was sealed with. */
export class WrongKey extends Error {}

const CHECK = "check";
/** What should survive a lock when it can't be sealed: work that hasn't been sent yet. */
const UNSENT = /^(outbox|photo)\//;

let database: Promise<IDBPDatabase<Files>> | null = null;
let current: OpenVault | null = null;
/** Stands in when there is no vault, because the passkey can't make a key. It lasts as long as the page does. */
const memory = new Map<string, Uint8Array<ArrayBuffer>>();

const files = (): Promise<IDBPDatabase<Files>> => {
  database ??= openDB<Files>("voila", 1, {
    upgrade: (db) => {
      db.createObjectStore("vaults", { keyPath: "credentialId" });
      db.createObjectStore("open");
      db.createObjectStore("items");
    },
  });
  return database;
};

const bytes = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text);

const keyFrom = async (secret: ArrayBuffer): Promise<CryptoKey> => {
  const material = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveKey"]);
  const how = { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: bytes("voila vault v1") };
  return crypto.subtle.deriveKey(how, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
};

/** The name is sealed in too, so one item can't be passed off as another. */
const seal = async (key: CryptoKey, name: string, data: Uint8Array<ArrayBuffer>): Promise<Sealed> => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv, data: await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: bytes(name) }, key, data) };
};

const unseal = async (key: CryptoKey, name: string, { iv, data }: Sealed): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: bytes(name) }, key, data));

const inside = (vault: OpenVault, name: string): string => `${vault.credentialId}/${name}`;

/**
 * What Voilà keeps on this device, sealed with a key that only the passkey can make. Opening it takes Face ID, with or
 * without a connection. Each passkey has a vault of its own.
 */
export const Vault = {
  isOpen: (): boolean => current !== null,

  /** The passkeys that have something here. Empty in a browser that won't store anything. */
  known: async (): Promise<string[]> => {
    try {
      return await (await files()).getAllKeys("vaults");
    } catch {
      return [];
    }
  },

  /** How long the vault of this passkey stays open. */
  lockMs: async (credentialId: string): Promise<number | null> =>
    (await (await files()).get("vaults", credentialId))?.lockMs ?? null,

  /** Takes the secret that the passkey made during Face ID. Throws WrongKey when it doesn't fit what is here. */
  open: async (credentialId: string, secret: ArrayBuffer, lockMs: number): Promise<{ locksAt: Date }> => {
    const db = await files();
    const key = await keyFrom(secret);
    const known = await db.get("vaults", credentialId);
    if (known) {
      await unseal(key, CHECK, known.check).catch(() => {
        throw new WrongKey();
      });
    }
    const check = known?.check ?? (await seal(key, CHECK, bytes(CHECK)));
    await db.put("vaults", { credentialId, lockMs, check });
    current = { credentialId, key, locksAt: Clock.now().getTime() + lockMs };
    await db.put("open", current, "now");
    for (const [name, data] of memory) await Vault.set(name, data);
    memory.clear();
    void navigator.storage?.persist?.();
    return { locksAt: new Date(current.locksAt) };
  },

  /** After a reload: open again without asking, if it hasn't been locked and its time isn't up. */
  resume: async (): Promise<{ locksAt: Date } | null> => {
    try {
      const saved = current ?? (await (await files()).get("open", "now")) ?? null;
      if (!saved) return null;
      const timeIsUp = saved.locksAt <= Clock.now().getTime();
      if (timeIsUp) {
        await Vault.close();
        return null;
      }
      current = saved;
      return { locksAt: new Date(saved.locksAt) };
    } catch {
      return null;
    }
  },

  /** When the person changes how long Voilà stays open. */
  setLock: async (lockMs: number, locksAt: Date): Promise<void> => {
    if (!current) return;
    const db = await files();
    const vault = await db.get("vaults", current.credentialId);
    if (vault) await db.put("vaults", { ...vault, lockMs });
    current = { ...current, locksAt: locksAt.getTime() };
    await db.put("open", current, "now");
  },

  close: async (): Promise<void> => {
    current = null;
    for (const name of memory.keys()) {
      const isUnsent = UNSENT.test(name);
      if (!isUnsent) memory.delete(name);
    }
    try {
      await (await files()).delete("open", "now");
    } catch {
      // Nothing was stored, so there is nothing to delete.
    }
  },

  get: async (name: string): Promise<Uint8Array<ArrayBuffer> | null> => {
    const vault = current;
    if (!vault) return memory.get(name) ?? null;
    const sealed = await (await files()).get("items", inside(vault, name));
    return sealed ? unseal(vault.key, name, sealed) : null;
  },

  set: async (name: string, data: Uint8Array<ArrayBuffer>): Promise<void> => {
    const vault = current;
    if (!vault) return void memory.set(name, data);
    const sealed = await seal(vault.key, name, data);
    await (await files()).put("items", sealed, inside(vault, name));
  },

  delete: async (name: string): Promise<void> => {
    if (!current) return void memory.delete(name);
    await (await files()).delete("items", inside(current, name));
  },

  /** The names of everything that starts with `prefix`. */
  names: async (prefix: string): Promise<string[]> => {
    if (!current) return [...memory.keys()].filter((name) => name.startsWith(prefix));
    const from = inside(current, prefix);
    const keys = await (await files()).getAllKeys("items", IDBKeyRange.bound(from, `${from}\uffff`));
    const skip = inside(current, "").length;
    return keys.map((key) => key.slice(skip));
  },

  /** Deletes everything, for every passkey. */
  wipe: async (): Promise<void> => {
    current = null;
    memory.clear();
    const db = await files();
    for (const store of ["vaults", "open", "items"] as const) await db.clear(store);
  },

  /** Forgets what was never stored. Each story starts with nothing. */
  forgetMemory: (): void => memory.clear(),
} as const;

/** The same, for things that are text. */
export const VaultText = {
  get: async (name: string): Promise<string | null> => {
    const data = await Vault.get(name);
    return data && new TextDecoder().decode(data);
  },
  set: (name: string, text: string): Promise<void> => Vault.set(name, bytes(text)),
} as const;
