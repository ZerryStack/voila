import { GoalRules } from "@voila/domain";
import { type FinishedGoal, type Goal, LocalDate } from "@voila/types";
import { type FormEvent, useState } from "react";
import { Link } from "wouter";
import { GoalCommands } from "#features/goals/application";
import { AreaInfo, GoalEntity } from "#features/goals/domain";
import { strings } from "#features/goals/language";
import { PhotoGallery } from "#features/goals/ui/PhotoGallery";
import { useT } from "#shared/hooks";
import { cn, Day } from "#shared/lib";
import { Button, ButtonLink, Field, Stone, TextArea, TextInput } from "#shared/ui";

interface Props {
  goal: Goal;
  /** Every goal, to show what the stone lands on and to count the year. */
  goals: readonly Goal[];
}

export const FinishGoal = ({ goal, goals }: Props) => {
  const t = useT(strings);
  const [finishedOn, setFinishedOn] = useState<string>(goal.finishedOn ?? Day.today());
  const [note, setNote] = useState(goal.note);
  const [saving, setSaving] = useState(false);
  const [placed, setPlaced] = useState<FinishedGoal | null>(null);
  const [editing] = useState(() => GoalRules.isFinished(goal));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const saved = await GoalCommands.finish(goal.id, { finishedOn: LocalDate(finishedOn), note });
    setSaving(false);
    const isPlaced = saved !== null && GoalRules.isFinished(saved);
    if (isPlaced) setPlaced(saved);
  };

  const year = Day.year(LocalDate(finishedOn || Day.today()));
  const below = GoalEntity.finishedIn(goals, year).filter(({ id }) => id !== goal.id);
  const daysEarly = placed?.targetOn ? Day.between(placed.finishedOn, placed.targetOn) : 0;

  return (
    <main className="flex flex-1 flex-col bg-pine px-6 pt-10 pb-9 text-white">
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
        <Link
          href={placed ? "/" : `/goals/${goal.id}`}
          className="flex min-h-11 items-center self-start font-semibold text-base hover:underline"
        >
          {t("common.back")}
        </Link>
        <div className="flex h-52 flex-col items-center justify-end" aria-hidden="true">
          <Stone
            shape="b"
            className={cn(
              "h-15 w-56 max-w-full -translate-x-2 px-6 text-ink",
              AreaInfo.color(goal.area),
              placed ? "animate-drop" : "mb-8",
            )}
          >
            <span className="truncate font-semibold text-base">{goal.title}</span>
          </Stone>
          {below.slice(0, 2).map((other, index) => (
            <Stone
              key={other.id}
              className={cn("h-12", index ? "w-68 -translate-x-3" : "w-62 translate-x-3", AreaInfo.color(other.area))}
            />
          ))}
        </div>
        <div className="h-2 rounded-full bg-pine-deep" />
        {placed ? (
          <div className="flex flex-1 flex-col gap-4 pt-8" role="status">
            <h1 className="text-balance font-bold font-display text-4xl leading-tight">
              {below.length === 0 ? t("finish.first", { year }) : t("finish.count", { count: below.length + 1, year })}
            </h1>
            <p className="text-lg text-pine-text">
              {daysEarly > 0 ? t("finish.early", { count: daysEarly }) : t("finish.saved")}
            </p>
            <div className="rounded-3xl bg-mist p-4 text-ink">
              <PhotoGallery goal={goal} />
            </div>
            <div className="mt-auto flex flex-col gap-2 pt-4">
              <ButtonLink href="/timeline">{t("finish.timeline")}</ButtonLink>
              <ButtonLink href="/" kind="quiet" className="text-white">
                {t("finish.home")}
              </ButtonLink>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-1 flex-col gap-5 pt-6">
            <h1 className="text-balance font-bold font-display text-3xl leading-tight">{t("finish.title")}</h1>
            <Field label={t("finish.note")}>
              <TextArea rows={4} maxLength={4000} value={note} onChange={(event) => setNote(event.target.value)} />
            </Field>
            <Field label={t("finish.on")}>
              <TextInput
                type="date"
                required
                max={Day.today()}
                value={finishedOn}
                onChange={(event) => setFinishedOn(event.target.value)}
              />
            </Field>
            <Button type="submit" className="mt-auto" disabled={saving}>
              {saving ? t("common.saving") : editing ? t("finish.update") : t("form.place")}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
};
