import type { PhotoId } from "@voila/types";

const SKIES = [
  ["#93bde4", "#f2c14e", "#2c5c54"],
  ["#f4906f", "#f4f7f6", "#163a35"],
  ["#bdaae6", "#f2c14e", "#4b5f5a"],
  ["#9ccb9a", "#f4f7f6", "#2c5c54"],
] as const;

/** A made-up landscape, the same every time for the same photo. */
export const drawPhoto = (id: PhotoId): string => {
  const seed = [...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
  const [sky, sun, hill] = SKIES[seed % SKIES.length] ?? SKIES[0];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" width="1600" height="1200">
    <rect width="160" height="120" fill="${sky}"/><circle cx="${30 + (seed % 90)}" cy="38" r="14" fill="${sun}"/>
    <path d="M0 92 Q40 ${50 + (seed % 20)} 85 84 T160 70 V120 H0Z" fill="${hill}" opacity=".7"/>
    <path d="M0 104 Q60 78 110 100 T160 94 V120 H0Z" fill="${hill}"/></svg>`;
};

/** A real picture file, as big as a camera's, for a story to choose. */
export const pickPhoto = async (): Promise<File> => {
  const canvas = Object.assign(document.createElement("canvas"), { width: 4032, height: 3024 });
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("No canvas.");
  pen.fillStyle = "#93bde4";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  const image = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  return new File([image ?? ""], "IMG_0001.png", { type: "image/png" });
};
