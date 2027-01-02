import { type Area, type Goal, LocalDate } from "@voila/types";
import { type FormEvent, useState } from "react";
import { Link } from "wouter";
import { GoalCommands } from "#features/goals/application";
import { strings } from "#features/goals/language";
import { AreaPicker } from "#features/goals/ui/AreaPicker";
import { type StepDraft, StepsEditor } from "#features/goals/ui/StepsEditor";
import { useT } from "#shared/hooks";
import { Day } from "#shared/lib";
import { Button, Field, Screen, SegmentedControl, TextArea, TextInput } from "#shared/ui";

interface Props {
  /** The goal to edit. Without one, this adds a new goal. */
  goal?: Goal;
  back: string;
  onSaved: (goal: Goal) => void;
}

export const GoalForm = ({ goal, back, onSaved }: Props) => {
  const t = useT(strings);
  const [kind, setKind] = useState<"working" | "someday" | "already">("working");
  const [title, setTitle] = useState(goal?.title ?? "");
  const [area, setArea] = useState<Area>(goal?.area ?? "health");
  const [target, setTarget] = useState<string>(goal?.targetOn ?? "");
  const [finished, setFinished] = useState<string>(Day.today());
  const [count, setCount] = useState(goal?.counter ? String(goal.counter.target) : "");
  const [why, setWhy] = useState(goal?.why ?? "");
  const [note, setNote] = useState("");
  const [steps, setSteps] = useState<StepDraft[]>(
    goal?.steps.map(({ id, text }) => ({ key: String(id), id, text })) ?? [],
  );
  const [saving, setSaving] = useState(false);
  const already = !goal && kind === "already";
  const hasTarget = goal ? !goal.someday : kind === "working";

  const save = (): Promise<Goal | null> => {
    if (already) return GoalCommands.logWin({ title, area, finishedOn: LocalDate(finished), note });
    const written = steps.filter((step) => step.text.trim() !== "");
    const common = {
      title: title.trim(),
      area,
      why: why.trim(),
      targetOn: target ? LocalDate(target) : null,
      countTo: count ? Number(count) : null,
    };
    const input = { ...common, steps: written.map(({ id, text }) => ({ id, text: text.trim() })) };
    return goal ? GoalCommands.update(goal, input) : GoalCommands.create({ ...input, someday: kind === "someday" });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const saved = await save();
    setSaving(false);
    if (saved) onSaved(saved);
  };

  const action = goal ? t("form.saveChanges") : already ? t("form.place") : t("form.save");

  return (
    <Screen title={goal ? t("form.edit") : t("form.add")}>
      <form onSubmit={submit} className="flex flex-1 flex-col gap-6">
        {!goal && (
          <SegmentedControl
            label={t("form.kind")}
            value={kind}
            onChange={setKind}
            options={[
              { value: "working", label: t("form.working") },
              { value: "someday", label: t("form.someday") },
              { value: "already", label: t("form.already") },
            ]}
          />
        )}
        <Field label={already ? t("form.titleDone") : t("form.title")}>
          <TextInput required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <AreaPicker value={area} onChange={setArea} />
        {already ? (
          <>
            <Field label={t("form.finished")}>
              <TextInput
                type="date"
                required
                max={Day.today()}
                value={finished}
                onChange={(event) => setFinished(event.target.value)}
              />
            </Field>
            <Field label={t("form.note")}>
              <TextArea maxLength={4000} value={note} onChange={(event) => setNote(event.target.value)} />
            </Field>
          </>
        ) : (
          <>
            {hasTarget && (
              <Field label={t("form.target")}>
                <TextInput type="date" value={target} onChange={(event) => setTarget(event.target.value)} />
              </Field>
            )}
            <Field label={t("form.count")}>
              <TextInput
                type="number"
                inputMode="numeric"
                min={2}
                max={100_000}
                aria-describedby="count-hint"
                value={count}
                onChange={(event) => setCount(event.target.value)}
              />
              <span id="count-hint" className="font-normal text-muted text-sm">
                {t("form.countHint")}
              </span>
            </Field>
            <StepsEditor steps={steps} onChange={setSteps} />
            <Field label={t("form.why")}>
              <TextArea maxLength={4000} value={why} onChange={(event) => setWhy(event.target.value)} />
            </Field>
          </>
        )}
        <div className="mt-auto flex flex-col items-center gap-2 pt-2">
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? t("common.saving") : action}
          </Button>
          <Link href={back} className="flex min-h-11 items-center px-4 font-semibold text-base hover:underline">
            {t("common.cancel")}
          </Link>
        </div>
      </form>
    </Screen>
  );
};
