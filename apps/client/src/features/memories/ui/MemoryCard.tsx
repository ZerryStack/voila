import type { Goal } from "@voila/types";
import { Link } from "wouter";
import { AreaInfo, GoalPhoto } from "#features/goals";
import { MemoriesView } from "#features/memories/domain";
import { strings } from "#features/memories/language";
import styles from "#features/memories/ui/MemoryCard.module.css";
import { useT } from "#shared/hooks";
import { cn, Day } from "#shared/lib";

/** Something finished around today in an earlier year. Most days there is nothing, and nothing is shown. */
export const MemoryCard = ({ goals }: { goals: readonly Goal[] }) => {
  const t = useT(strings);
  const memory = MemoriesView.pick(goals, Day.today());
  if (!memory) return null;
  const { goal, years, exact } = memory;
  const [photo] = goal.photos;
  return (
    <section>
      <Link href={`/goals/${goal.id}`} className={cn(styles.card, AreaInfo.color(goal.area))}>
        <span className="flex min-w-0 flex-1 flex-col gap-1 p-5">
          <span className="font-medium text-sm">{t(exact ? "exact" : "near", { count: years })}</span>
          <span className={styles.title}>{goal.title}</span>
          {goal.note && <span className="line-clamp-2 break-words text-base leading-snug">{goal.note}</span>}
        </span>
        {photo && <GoalPhoto photo={photo} alt="" className={styles.photo} />}
      </Link>
    </section>
  );
};
