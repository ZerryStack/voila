import type { Goal } from "@voila/types";
import { Link } from "wouter";
import { YearView } from "#features/year/domain";
import { strings } from "#features/year/language";
import { useT } from "#shared/hooks";
import { Day } from "#shared/lib";

/** Points to the year in review while the year is ending, and for two weeks after. */
export const YearInvitation = ({ goals }: { goals: readonly Goal[] }) => {
  const t = useT(strings);
  const year = YearView.toLookBackOn(goals, Day.today());
  if (year === null) return null;
  return (
    <Link
      href={`/year/${year}`}
      className="flex min-h-14 items-center justify-between gap-4 rounded-3xl bg-lichen px-5 py-3 font-semibold text-base hover:bg-[#cde254]"
    >
      {t("invitation", { year })}
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        className="size-4 shrink-0 fill-none stroke-2 stroke-current"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 2l6 6-6 6" />
      </svg>
    </Link>
  );
};
