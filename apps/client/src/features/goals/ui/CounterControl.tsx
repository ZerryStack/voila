import type { Counter } from "@voila/types";
import { strings } from "#features/goals/language";
import { useT } from "#shared/hooks";
import { cn } from "#shared/lib";

interface Props {
  counter: Counter;
  /** Whole class name, from AreaInfo. */
  color: string;
  onCount: (by: 1 | -1) => void;
}

const ROUND = "flex size-14 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-40";

export const CounterControl = ({ counter: { done, target }, color, onCount }: Props) => {
  const t = useT(strings);
  const sign = (path: string) => (
    <svg aria-hidden="true" viewBox="0 0 22 22" className="size-6 stroke-[2.4] stroke-current" strokeLinecap="round">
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
          className={cn(ROUND, "border-2 border-edge hover:bg-fog")}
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
          className={cn(ROUND, "bg-lichen hover:bg-[#cde254]")}
        >
          {sign("M11 4v14M4 11h14")}
        </button>
      </div>
      <div aria-hidden="true" className="h-3 overflow-hidden rounded-full bg-fog">
        <div
          className={cn("h-full rounded-full transition-[width]", color)}
          style={{ width: `${Math.min(100, (done / target) * 100)}%` }}
        />
      </div>
      {done >= target && <p className="text-base text-muted">{t("counter.reached")}</p>}
    </section>
  );
};
