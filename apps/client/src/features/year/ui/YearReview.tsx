import type { Goal } from "@voila/types";
import { Link } from "wouter";
import { AreaInfo } from "#features/goals";
import { YearView } from "#features/year/domain";
import { strings } from "#features/year/language";
import { useT } from "#shared/hooks";
import { cn, Day } from "#shared/lib";
import { Stone } from "#shared/ui";

interface Props {
  goals: readonly Goal[];
  year: number;
  thisYear: number;
}

export const YearReview = ({ goals, year, thisYear }: Props) => {
  const t = useT(strings);
  const { total, areas, remembered, previous, next } = YearView.build(goals, year, thisYear);
  return (
    <main className="flex flex-1 flex-col bg-lichen px-6 pt-12 pb-10">
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-8">
        <h1 className="text-balance font-bold font-display text-5xl leading-none">
          {total === 0 ? t("empty", { year }) : t("title", { year, count: total })}
        </h1>
        {total === 0 && <p className="text-lg">{t("emptyText")}</p>}
        {areas.length > 0 && (
          <section>
            <h2 className="mb-3 font-semibold text-lg">{t("areas")}</h2>
            <ul className="flex flex-col gap-3">
              {areas.map(({ area, count }) => (
                <li key={area} className="grid grid-cols-[5.5rem_minmax(0,1fr)_2rem] items-center gap-3 text-base">
                  <span className="font-medium">{AreaInfo.label(area)}</span>
                  <span className="flex flex-wrap gap-1.5" aria-hidden="true">
                    {Array.from({ length: count }, (_, index) => (
                      <Stone
                        key={index}
                        shape={index % 2 ? "b" : "a"}
                        className={cn("h-7.5 w-14 border-[1.5px] border-ink", AreaInfo.color(area))}
                      />
                    ))}
                  </span>
                  <span className="text-right font-semibold">{count}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {remembered && (
          <section>
            <h2 className="mb-1.5 font-semibold text-lg">
              {t("note", { month: Day.monthName(remembered.finishedOn) })}
            </h2>
            <p className="line-clamp-6 text-pretty break-words font-display font-medium text-3xl leading-snug">
              {remembered.note}
            </p>
            <Link
              href={`/goals/${remembered.id}`}
              className="flex min-h-11 items-center self-start font-medium text-base hover:underline"
            >
              {remembered.title}
            </Link>
          </section>
        )}
        {(previous !== null || next !== null) && (
          <nav aria-label={t("years")} className="mt-auto flex justify-between font-bold font-display text-2xl">
            {[previous, next].map((other, index) =>
              other === null ? (
                <span key={index ? "next" : "previous"} />
              ) : (
                <Link
                  key={index ? "next" : "previous"}
                  href={`/year/${other}`}
                  className="flex min-h-11 items-center hover:underline"
                >
                  {other}
                </Link>
              ),
            )}
          </nav>
        )}
      </div>
    </main>
  );
};
