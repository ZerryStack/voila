import type { Goal } from "@voila/types";
import { Link } from "wouter";
import { AreaInfo } from "#features/goals";
import { StackView } from "#features/stack/domain";
import { strings } from "#features/stack/language";
import styles from "#features/stack/ui/GoalStack.module.css";
import { useT } from "#shared/hooks";
import { cn, Day } from "#shared/lib";
import { ButtonLink, Stone } from "#shared/ui";

/** A year of finished goals, one stone each. */
export const GoalStack = ({ goals, year }: { goals: readonly Goal[]; year: number }) => {
  const t = useT(strings);
  const { stones, hidden, total } = StackView.build(goals, year);
  return (
    <section className={styles.scene}>
      <div className="flex items-end justify-between gap-4 md:flex-col-reverse md:items-start md:gap-1">
        <h1 className="text-balance font-bold font-display text-4xl leading-tight md:text-6xl">
          {total === 0 ? t("none", { year }) : t("title", { count: total })}
        </h1>
        {total > 0 && <p className="pb-1 font-medium text-lg text-pine-text md:pb-0">{year}</p>}
      </div>
      {total === 0 && (
        <div className="flex flex-col items-start gap-6 pt-4">
          <p className="max-w-sm text-lg text-pine-text">{t("noneText")}</p>
          <ButtonLink href="/goals/new">{t("addWin")}</ButtonLink>
        </div>
      )}
      <div className="mx-auto mt-auto flex w-full max-w-lg flex-col items-center pt-8">
        <ul aria-label={t("list", { year })} className="flex w-full flex-col items-center">
          {stones.map(({ goal, width, shift, shape }) => (
            <li key={goal.id} style={{ width: `${width}%`, transform: `translateX(${shift}%)` }}>
              <Link href={`/goals/${goal.id}`} className={styles.lift}>
                <Stone
                  shape={shape}
                  className={cn(styles.stone, stones.length < 8 && styles.tall, AreaInfo.color(goal.area))}
                >
                  <span className="flex min-w-0 flex-col items-center leading-tight">
                    <span className="max-w-full truncate font-semibold text-base leading-tight">{goal.title}</span>
                    <span className="text-sm leading-tight">{Day.short(goal.finishedOn)}</span>
                  </span>
                </Stone>
              </Link>
            </li>
          ))}
        </ul>
        {hidden > 0 && (
          <Link
            href="/timeline"
            className="flex min-h-11 items-center font-medium text-base text-pine-text hover:underline"
          >
            {t("hidden", { count: hidden })}
          </Link>
        )}
        <div className={styles.ground} />
      </div>
    </section>
  );
};
