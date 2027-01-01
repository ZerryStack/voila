import { useEffect, useId, useRef } from "react";
import { cn } from "#shared/lib";
import { Button } from "#shared/ui/Button";

interface Props {
  open: boolean;
  title: string;
  text: string;
  confirm: string;
  cancel: string;
  /** safe is for something that can be undone. */
  kind?: "danger" | "safe";
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog = ({ open, title, text, confirm, cancel, kind = "danger", onConfirm, onCancel }: Props) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      onClose={onCancel}
      aria-labelledby={heading}
      className="m-auto w-[min(26rem,calc(100vw-3rem))] rounded-3xl bg-white p-6 text-ink backdrop:bg-pine-deep/60"
    >
      <h2 id={heading} className="font-bold font-display text-2xl">
        {title}
      </h2>
      <p className="mt-2 text-base text-muted">{text}</p>
      <div className="mt-6 flex gap-3">
        <Button kind="outline" className="min-h-12 flex-1 px-4 text-base" onClick={onCancel}>
          {cancel}
        </Button>
        <Button
          className={cn(
            "min-h-12 flex-1 px-4 text-base",
            kind === "danger" && "bg-danger text-white hover:bg-[#8a3017]",
          )}
          onClick={onConfirm}
        >
          {confirm}
        </Button>
      </div>
    </dialog>
  );
};
