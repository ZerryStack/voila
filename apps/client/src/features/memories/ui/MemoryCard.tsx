import type { Goal } from "@voila/types";
import { Link } from "wouter";
import { AreaInfo, PhotoInfo } from "#features/goals";
import { MemoriesView } from "#features/memories/domain";
import { strings } from "#features/memories/language";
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
      <Link
        href={`/goals/${goal.id}`}
        className={cn("group flex overflow-hidden rounded-3xl", AreaInfo.color(goal.area))}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1 p-5">
          <span className="font-medium text-sm">{t(exact ? "exact" : "near", { count: years })}</span>
          <span className="text-balance break-words font-bold font-display text-xl leading-tight group-hover:underline">
            {goal.title}
          </span>
          {goal.note && <span className="line-clamp-2 break-words text-base leading-snug">{goal.note}</span>}
        </span>
        {photo && <img src={PhotoInfo.address(photo.id)} alt="" className="w-28 shrink-0 object-cover sm:w-36" />}
      </Link>
    </section>
  );
};
