import type { PhotoSize } from "@voila/types";
import { PhotoInfo } from "#features/goals/domain";

/**
 * Draws a picture again as a smaller JPEG. That also leaves behind everything a camera writes into the file, such as
 * where it was taken.
 */
export const shrinkPhoto = async (file: Blob): Promise<{ image: Blob; size: PhotoSize }> => {
  const picture = await createImageBitmap(file);
  const size = PhotoInfo.fit(picture);
  const canvas = Object.assign(document.createElement("canvas"), size);
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("No canvas.");
  pen.fillStyle = "white"; // A JPEG can't be see-through.
  pen.fillRect(0, 0, size.width, size.height);
  pen.drawImage(picture, 0, 0, size.width, size.height);
  picture.close();
  const image = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!image) throw new Error("No image.");
  return { image, size };
};
