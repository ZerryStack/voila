import type { Counter } from "@voila/types";
import { strings } from "#features/goals/language";
import styles from "#features/goals/ui/CounterControl.module.css";
import { useT } from "#shared/hooks";
import { cn } from "#shared/lib";

interface Props {
  counter: Counter;
  /** Whole class name, from AreaInfo. */
  color: string;
  onCount: (by: 1 | -1) => void;
}

export const CounterControl = ({ counter: { done, target }, color, onCount }: Props) => {
  const t = useT(strings);
  const sign = (path: string) => (
    <svg aria-hidden="true" viewBox="0 0 22 22" className={styles.sign}>
      <path d={path} />
    </svg>
  );
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold text-lg">{t("counter.title")}</h2>
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          aria-label={t("counter.less")}
          disabled={done === 0}
          onClick={() => onCount(-1)}
          className={cn(styles.round, styles.less)}
        >
          {sign("M4 11h14")}
        </button>
        <p role="status" className="flex items-baseline gap-2">
          <span className="font-bold font-display text-6xl leading-none">{done}</span>
          <span className="text-lg text-muted">{t("counter.of", { target })}</span>
        </p>
        <button
          type="button"
          aria-label={t("counter.more")}
          onClick={() => onCount(1)}
          className={cn(styles.round, styles.more)}
        >
          {sign("M11 4v14M4 11h14")}
        </button>
      </div>
      <div aria-hidden="true" className={styles.track}>
        <div className={cn(styles.bar, color)} style={{ width: `${Math.min(100, (done / target) * 100)}%` }} />
      </div>
      {done >= target && <p className="text-base text-muted">{t("counter.reached")}</p>}
    </section>
  );
};
