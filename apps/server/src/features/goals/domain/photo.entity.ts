import { PhotoId } from "@voila/types";
import { subDays } from "date-fns";
import { BusinessLogicError } from "#shared/domain";

const JPEG = [0xff, 0xd8, 0xff];

export const PhotoEntity = {
  /** Netlify stops a request at 6 MB, and a picture grows by a third on the way in. The app sends far less. */
  MOST_BYTES: 4_000_000,

  newId: (now: Date): PhotoId => PhotoId(`${now.getTime()}-${crypto.randomUUID()}`),

  /** The app turns every picture into a JPEG first, so anything else did not come from it. */
  check: (image: ArrayBuffer): void => {
    const start = new Uint8Array(image.slice(0, JPEG.length));
    if (!JPEG.every((byte, index) => start[index] === byte)) throw new BusinessLogicError("That isn't a photo.");
  },

  /**
   * The ones nothing points to any more. A new one is left alone for a day, because a photo is stored a moment before
   * its goal knows about it.
   */
  unused: (stored: readonly PhotoId[], used: ReadonlySet<PhotoId>, now: Date): PhotoId[] => {
    const yesterday = subDays(now, 1).getTime();
    return stored.filter((id) => !used.has(id) && Number(id.split("-")[0]) < yesterday);
  },
} as const;
