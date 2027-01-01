import { BackupRules, GoalRules } from "@voila/domain";
import type { Goal } from "@voila/types";
import { useState } from "react";
import { Link } from "wouter";
import { GoalCommands } from "#features/goals/application";
import { AreaInfo, GoalEntity } from "#features/goals/domain";
import { strings } from "#features/goals/language";
import { CounterControl } from "#features/goals/ui/CounterControl";
import { EntryLog } from "#features/goals/ui/EntryLog";
import { PhotoGallery } from "#features/goals/ui/PhotoGallery";
import { useT } from "#shared/hooks";
import { cn, Day } from "#shared/lib";
import { Button, ButtonLink, ConfirmDialog } from "#shared/ui";

export const GoalDetail = ({ goal, onRemoved }: { goal: Goal; onRemoved: () => void }) => {
  const t = useT(strings);
  const [asking, setAsking] = useState(false);
  const area = AreaInfo.label(goal.area);
  const finished = GoalRules.isFinished(goal);
  const hasPhotos = goal.photos.length > 0;
  const inProgress = !finished && !goal.someday;
  const counter = finished ? null : goal.counter;
  const showNote = finished && goal.note !== "";
  const photosComeFirst = finished || hasPhotos;
  const photosComeLast = inProgress && !hasPhotos;
  const showEntries = !goal.someday || goal.entries.length > 0;
  const finishingIsSecondary = finished || goal.someday;
  const when = finished
    ? t("goal.finished", { area, day: Day.long(goal.finishedOn) })
    : goal.someday
      ? t("goal.someday", { area })
      : goal.targetOn
        ? t("goal.by", { area, day: Day.long(goal.targetOn) })
        : area;

  const remove = async () => {
    setAsking(false);
    const removed = await GoalCommands.remove(goal.id);
    if (removed) onRemoved();
  };

  return (
    <main className="flex flex-1 flex-col">
      <header className={cn("px-6 pt-10 pb-6", AreaInfo.color(goal.area))}>
        <div className="mx-auto flex max-w-xl flex-col gap-3">
          <Link href="/" className="flex min-h-11 items-center self-start font-semibold text-base hover:underline">
            {t("common.back")}
          </Link>
          <h1 className="text-balance break-words font-bold font-display text-4xl leading-tight">{goal.title}</h1>
          <p className="font-medium text-base">{when}</p>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-7 px-6 pt-7 pb-10">
        {showNote && (
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold text-lg">{t("goal.note")}</h2>
            <p className="whitespace-pre-line text-pretty break-words font-display font-medium text-2xl leading-snug">
              {goal.note}
            </p>
          </section>
        )}
        {counter && (
          <CounterControl
            counter={counter}
            color={AreaInfo.color(goal.area)}
            onCount={(by) => void GoalCommands.count(goal.id, by)}
          />
        )}
        {photosComeFirst && <PhotoGallery goal={goal} />}
        {goal.steps.length > 0 && (
          <section>
            <h2 className="mb-1 font-semibold text-lg">
              {t("goal.steps", { done: GoalEntity.stepsDone(goal), total: goal.steps.length })}
            </h2>
            <ul>
              {goal.steps.map((step) => (
                <li key={step.id} className="border-line border-b">
                  <label className="flex min-h-13 cursor-pointer items-center gap-3.5 py-2 text-base">
                    <input
                      type="checkbox"
                      className="size-5.5 shrink-0 accent-pine"
                      checked={step.done}
                      onChange={(event) => void GoalCommands.setStep(goal.id, step.id, event.target.checked)}
                    />
                    <span className={cn("min-w-0 break-words", step.done && "text-muted")}>{step.text}</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        )}
        {goal.why && (
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold text-lg">{t("goal.why")}</h2>
            <p className="whitespace-pre-line text-pretty break-words text-base text-muted leading-relaxed">
              {goal.why}
            </p>
          </section>
        )}
        {showEntries && <EntryLog goal={goal} />}
        {photosComeLast && <PhotoGallery goal={goal} />}
        <div className="mt-auto flex flex-col gap-3 pt-2">
          {goal.someday && (
            <Button onClick={() => void GoalCommands.setSomeday(goal.id, false)}>{t("goal.start")}</Button>
          )}
          <ButtonLink href={`/goals/${goal.id}/finish`} kind={finishingIsSecondary ? "outline" : "primary"}>
            {finished ? t("goal.editFinish") : t("goal.markDone")}
          </ButtonLink>
          <div className="flex flex-wrap items-center justify-between gap-x-6">
            <ButtonLink href={`/goals/${goal.id}/edit`} kind="quiet">
              {t("goal.edit")}
            </ButtonLink>
            {inProgress && (
              <Button kind="quiet" onClick={() => void GoalCommands.setSomeday(goal.id, true)}>
                {t("goal.setAside")}
              </Button>
            )}
            {finished && (
              <Button kind="quiet" onClick={() => void GoalCommands.reopen(goal.id)}>
                {t("goal.reopen")}
              </Button>
            )}
            <Button kind="danger" onClick={() => setAsking(true)}>
              {t("goal.remove")}
            </Button>
          </div>
        </div>
      </div>
      <ConfirmDialog
        open={asking}
        title={t("goal.removeTitle")}
        text={t("goal.removeText", { title: goal.title, days: BackupRules.KEPT_DAYS })}
        confirm={t("goal.removeConfirm")}
        cancel={t("common.cancel")}
        onConfirm={() => void remove()}
        onCancel={() => setAsking(false)}
      />
    </main>
  );
};
