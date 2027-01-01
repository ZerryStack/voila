import { FileId } from "@voila/types";

/** The kinds of file that can be uploaded, each with the bytes it always starts with. Add a line to allow another. */
const SIGNATURES = { "image/jpeg": [0xff, 0xd8, 0xff] } as const;
export type FileType = keyof typeof SIGNATURES;

export const FileRules = {
  /** Netlify stops a request at 6 MB, and a file grows by a third on the way in. */
  MOST_BYTES: 4_000_000,

  /** An ID says when the file was added, and then something nobody could guess. */
  newId: (now: Date): FileId => FileId(`${now.getTime()}-${crypto.randomUUID()}`),

  addedAt: (id: FileId): Date => new Date(Number(id.slice(0, id.indexOf("-")))),

  /** What a file really is, whatever it was said to be. Null for anything that isn't allowed. */
  typeOf: (bytes: ArrayBuffer | Uint8Array<ArrayBuffer>): FileType | null => {
    const start = new Uint8Array(bytes.slice(0, 16));
    const types = Object.keys(SIGNATURES) as FileType[];
    return types.find((type) => SIGNATURES[type].every((byte, index) => start[index] === byte)) ?? null;
  },
} as const;
