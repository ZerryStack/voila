import type { Area, Goal } from "@voila/types";
import { useState } from "react";
import { Link } from "wouter";
import { AreaInfo, PhotoInfo } from "#features/goals";
import { TimelineView } from "#features/timeline/domain";
import { strings } from "#features/timeline/language";
import { useT } from "#shared/hooks";
import { cn, Day } from "#shared/lib";
import { Screen, Stone, TextInput } from "#shared/ui";

export const Timeline = ({ goals }: { goals: readonly Goal[] }) => {
  const t = useT(strings);
  const [search, setSearch] = useState("");
  const [area, setArea] = useState<Area | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const filtering = search.trim() !== "" || area !== null || year !== null;
  const choices = TimelineView.choices(goals);
  const years = TimelineView.build(goals, { search, area, year });
  const found = years.reduce((count, { goals: its }) => count + its.length, 0);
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
      {choices.areas.length > 0 && (
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">{t("area")}</legend>
          {choices.areas.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === area}
              onClick={() => setArea(option === area ? null : option)}
              className={cn(
                "min-h-11 rounded-full border-2 border-line px-4 font-medium text-sm hover:border-edge",
                option === area && ["border-ink", AreaInfo.color(option)],
              )}
            >
              {AreaInfo.label(option)}
            </button>
          ))}
        </fieldset>
      )}
      {choices.years.length > 0 && (
        <div className="flex items-center justify-between gap-4">
          <p role="status" className="text-base text-muted">
            {filtering && t("found", { count: found })}
          </p>
          <select
            aria-label={t("year")}
            value={year ?? ""}
            onChange={(event) => setYear(event.target.value ? Number(event.target.value) : null)}
            className="h-11 rounded-full border-2 border-line bg-white px-4 font-medium text-base"
          >
            <option value="">{t("allYears")}</option>
            {choices.years.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      )}
      {years.length === 0 && <p className="text-base text-muted">{filtering ? t("none") : t("empty")}</p>}
      {years.map(({ year: shown, goals: inYear }) => (
        <section key={shown}>
          <h2 className="font-bold font-display text-2xl">{shown}</h2>
          <ul>
            {inYear.map((goal) => (
              <li key={goal.id} className="border-line border-b">
                <Link href={`/goals/${goal.id}`} className="group flex items-start gap-3.5 py-3.5">
                  <Stone className={cn("h-11 w-16", AreaInfo.color(goal.area))}>
                    <span className="font-semibold text-sm">{Day.short(goal.finishedOn)}</span>
                  </Stone>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="break-words font-semibold text-base group-hover:underline">{goal.title}</span>
                    <span className="line-clamp-2 break-words text-muted text-sm leading-snug">
                      {goal.note || AreaInfo.label(goal.area)}
                    </span>
                  </span>
                  {goal.photos[0] && (
                    <img
                      src={PhotoInfo.address(goal.photos[0].id)}
                      alt=""
                      loading="lazy"
                      className="size-14 shrink-0 rounded-xl bg-fog object-cover"
                    />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Screen>
  );
};
