import type { Goal } from "@voila/types";
import { Link } from "wouter";
import { AreaInfo, GoalEntity } from "#features/goals/domain";
import { strings } from "#features/goals/language";
import { useT } from "#shared/hooks";
import { cn, Day } from "#shared/lib";
import { Stone } from "#shared/ui";

export const InProgressList = ({ goals }: { goals: readonly Goal[] }) => {
  const t = useT(strings);
  const open = GoalEntity.inProgress(goals);
  return (
    <section>
      <h2 className="mb-1 font-bold font-display text-2xl">{t("list.title")}</h2>
      {open.length === 0 && <p className="py-3 text-base text-muted">{t("list.empty")}</p>}
      <ul>
        {open.map((goal) => {
          const next = GoalEntity.nextStep(goal);
          const area = AreaInfo.label(goal.area);
          return (
            <li key={goal.id} className="border-line border-b">
              <Link href={`/goals/${goal.id}`} className="group flex min-h-16 items-center gap-3.5 py-3">
                <Stone className={cn("h-7 w-10", AreaInfo.color(goal.area))} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold text-base group-hover:underline">{goal.title}</span>
                  <span className="text-muted text-sm">
                    {goal.targetOn
                      ? t("list.by", { area, day: Day.near(goal.targetOn) })
                      : t("list.added", { area, day: Day.near(Day.of(goal.createdAt)) })}
                  </span>
                  {next && <span className="truncate text-muted text-sm">{t("list.next", { step: next.text })}</span>}
                </span>
                {goal.steps.length > 0 && (
                  <span className="shrink-0 text-muted text-sm">
                    {t("list.progress", { done: GoalEntity.stepsDone(goal), total: goal.steps.length })}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
