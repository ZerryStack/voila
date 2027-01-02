import type { Goal } from "@voila/types";
import { useEffect, useRef } from "react";
import { YearCardCommands } from "#features/year/application";
import { strings } from "#features/year/language";
import styles from "#features/year/ui/YearCardDialog.module.css";
import { useT } from "#shared/hooks";
import { Button } from "#shared/ui";

interface Props {
  goals: readonly Goal[];
  year: number;
  total: number;
  onClose: () => void;
}

/** Shows the picture before it goes anywhere. The share sheet only opens from a tap, so it has to be ready by then. */
export const YearCardDialog = ({ goals, year, total, onClose }: Props) => {
  const t = useT(strings);
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
    if (canvas.current) void YearCardCommands.draw(canvas.current, goals, year, total);
  }, [goals, year, total]);

  return (
    <dialog ref={dialog} onClose={onClose} aria-label={t("card.label", { year })} className={styles.dialog}>
      <canvas ref={canvas} className={styles.picture} />
      <div className="mt-4 flex gap-3">
        <Button kind="outline" className="min-h-12 flex-1 px-4 text-base" onClick={() => dialog.current?.close()}>
          {t("card.close")}
        </Button>
        <Button
          className="min-h-12 flex-1 px-4 text-base"
          onClick={() => canvas.current && void YearCardCommands.share(canvas.current, year)}
        >
          {t("card.save")}
        </Button>
      </div>
    </dialog>
  );
};
