import type { FileId } from "@voila/types";

/** The browser sends the session cookie along, so nobody else can open one. */
export const FileAddress = {
  /** For request(). */
  path: (id: FileId): string => `/files/${id}`,
  /** For an <img> or a link. */
  of: (id: FileId): string => `/api/files/${id}`,
} as const;
