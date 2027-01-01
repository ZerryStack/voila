import type { Goal } from "@voila/types";
import { useState } from "react";
import { Link } from "wouter";
import { AreaInfo } from "#features/goals";
import { TimelineView } from "#features/timeline/domain";
import { strings } from "#features/timeline/language";
import { useT } from "#shared/hooks";
import { cn, Day } from "#shared/lib";
import { Screen, Stone, TextInput } from "#shared/ui";

export const Timeline = ({ goals }: { goals: readonly Goal[] }) => {
  const t = useT(strings);
  const [search, setSearch] = useState("");
  const years = TimelineView.build(goals, search);
  return (
    <Screen title={t("title")}>
      <TextInput
        type="search"
        aria-label={t("search")}
        placeholder={t("search")}
        className="h-12 rounded-full px-4"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {years.length === 0 && <p className="text-base text-muted">{search.trim() ? t("none") : t("empty")}</p>}
      {years.map(({ year, goals: inYear }) => (
        <section key={year}>
          <h2 className="font-bold font-display text-2xl">{year}</h2>
          <ul>
            {inYear.map((goal) => (
              <li key={goal.id} className="border-line border-b">
                <Link href={`/goals/${goal.id}`} className="group flex items-start gap-3.5 py-3.5">
                  <Stone className={cn("h-11 w-14", AreaInfo.color(goal.area))}>
                    <span className="font-semibold text-sm">{Day.month(goal.finishedOn)}</span>
                  </Stone>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="break-words font-semibold text-base group-hover:underline">{goal.title}</span>
                    <span className="line-clamp-2 break-words text-muted text-sm leading-snug">
                      {goal.note || AreaInfo.label(goal.area)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Screen>
  );
};
