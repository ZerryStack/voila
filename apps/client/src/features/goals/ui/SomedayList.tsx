import type { Goal } from "@voila/types";
import { Link } from "wouter";
import { AreaInfo, GoalEntity } from "#features/goals/domain";
import { strings } from "#features/goals/language";
import styles from "#features/goals/ui/SomedayList.module.css";
import { useT } from "#shared/hooks";
import { cn } from "#shared/lib";
import { Stone } from "#shared/ui";

/** Shown only once there is something in it, so the home screen stays as short as it can be. */
export const SomedayList = ({ goals }: { goals: readonly Goal[] }) => {
  const t = useT(strings);
  const ideas = GoalEntity.someday(goals);
  if (ideas.length === 0) return null;
  return (
    <section>
      <h2 className="font-bold font-display text-2xl">{t("someday.title")}</h2>
      <p className="mb-1 text-muted text-sm">{t("someday.text")}</p>
      <ul>
        {ideas.map((goal) => (
          <li key={goal.id} className="border-line border-b">
            <Link href={`/goals/${goal.id}`} className={styles.goal}>
              <Stone className={cn("h-5 w-7", AreaInfo.color(goal.area))} />
              <span className={styles.title}>{goal.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};
