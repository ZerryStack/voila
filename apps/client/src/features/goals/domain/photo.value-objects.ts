import { PHOTO_LIMIT, type Photo, type PhotoId, type PhotoSize } from "@voila/types";

/** Sharp on any phone or tablet, and a tenth of the size a camera makes. */
const LONGEST_SIDE = 1600;

export const PhotoInfo = {
  /** The browser sends the session cookie with it, so nobody else can open it. */
  address: (id: PhotoId): string => `/api/photos/${id}`,

  hasRoom: (photos: readonly Photo[]): boolean => photos.length < PHOTO_LIMIT,

  /** The same shape, made small enough to send. A small picture is never made bigger. */
  fit: ({ width, height }: PhotoSize): PhotoSize => {
    const scale = Math.min(1, LONGEST_SIDE / Math.max(width, height));
    return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
  },
} as const;
