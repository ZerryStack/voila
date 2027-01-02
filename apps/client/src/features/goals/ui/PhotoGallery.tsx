import { BackupRules } from "@voila/domain";
import type { Goal, Photo } from "@voila/types";
import { useEffect, useRef, useState } from "react";
import { GoalCommands } from "#features/goals/application";
import { PhotoInfo } from "#features/goals/domain";
import { strings } from "#features/goals/language";
import { GoalPhoto } from "#features/goals/ui/GoalPhoto";
import { useT } from "#shared/hooks";
import { cn } from "#shared/lib";
import { Button, ConfirmDialog } from "#shared/ui";

/** A goal's photos, with a place to add more. One photo is shown large, and several as a grid. */
export const PhotoGallery = ({ goal }: { goal: Goal }) => {
  const t = useT(strings);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Photo | null>(null);
  const [removing, setRemoving] = useState<Photo | null>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const { photos } = goal;
  const alt = (photo: Photo) => t("photos.alt", { number: photos.indexOf(photo) + 1, title: goal.title });

  useEffect(() => {
    if (open) viewer.current?.showModal();
    else viewer.current?.close();
  }, [open]);

  const add = async (files: File[]) => {
    setAdding(true);
    for (const file of files) {
      const added = await GoalCommands.addPhoto(goal.id, file);
      if (!added) break;
    }
    setAdding(false);
  };

  const several = photos.length > 1;
  const hasRoom = PhotoInfo.hasRoom(photos);

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold text-lg">{t("photos.title")}</h2>
      {photos.length > 0 && (
        <ul className={cn("grid gap-2", several && "grid-cols-2 sm:grid-cols-3")}>
          {photos.map((photo) => (
            <li key={photo.id}>
              <button
                type="button"
                onClick={() => setOpen(photo)}
                className="block w-full overflow-hidden rounded-2xl bg-fog"
              >
                <GoalPhoto
                  photo={photo}
                  alt={alt(photo)}
                  explain
                  className={cn("w-full object-cover", several ? "aspect-square" : "max-h-112")}
                />
              </button>
            </li>
          ))}
        </ul>
      )}
      {hasRoom && (
        <label
          className={cn(
            "flex min-h-14 cursor-pointer items-center justify-center rounded-2xl border-2 border-edge border-dashed px-4 font-semibold text-base hover:bg-fog has-focus-visible:outline-3 has-focus-visible:outline-edge",
            adding && "opacity-60",
          )}
        >
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={adding}
            className="sr-only"
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              event.target.value = ""; // So the same photo can be picked again.
              if (files.length > 0) void add(files);
            }}
          />
          {adding ? t("photos.adding") : t("photos.add")}
        </label>
      )}
      <dialog
        ref={viewer}
        onClose={() => setOpen(null)}
        aria-label={open ? alt(open) : undefined}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-pine-deep text-white backdrop:bg-pine-deep"
      >
        {open && (
          <div className="flex h-full flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
            <GoalPhoto explain photo={open} alt={alt(open)} className="min-h-0 flex-1 object-contain" />
            <div className="flex flex-row-reverse justify-between gap-4 px-2 pt-3">
              <Button kind="quiet" className="text-white" onClick={() => setOpen(null)}>
                {t("photos.close")}
              </Button>
              <Button
                kind="quiet"
                className="text-white"
                onClick={() => {
                  setRemoving(open);
                  setOpen(null);
                }}
              >
                {t("photos.remove")}
              </Button>
            </div>
          </div>
        )}
      </dialog>
      <ConfirmDialog
        open={removing !== null}
        title={t("photos.removeTitle")}
        text={t("photos.removeText", { days: BackupRules.KEPT_DAYS })}
        confirm={t("photos.remove")}
        cancel={t("common.cancel")}
        onConfirm={() => {
          if (removing) void GoalCommands.removePhoto(goal.id, removing.id);
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      />
    </section>
  );
};
