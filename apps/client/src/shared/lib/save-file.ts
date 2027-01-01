/** Saves a file to this device. */
export const saveFile = (file: File): void => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
};

/** Opens the share sheet where there is one, so a picture can go to Photos. Saves the file anywhere else. */
export const shareFile = async (file: File): Promise<void> => {
  const canShare = navigator.canShare?.({ files: [file] }) ?? false;
  if (!canShare) return saveFile(file);
  await navigator.share({ files: [file] }).catch((error: DOMException) => {
    if (error.name !== "AbortError") throw error; // Closing the sheet isn't a failure.
  });
};
