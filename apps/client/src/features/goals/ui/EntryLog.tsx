import { type Entry, type Goal, LocalDate } from "@voila/types";
import { type FormEvent, useState } from "react";
import { GoalCommands } from "#features/goals/application";
import { strings } from "#features/goals/language";
import { useT } from "#shared/hooks";
import { Day } from "#shared/lib";
import { Button, ConfirmDialog, TextArea, TextInput } from "#shared/ui";

const FEW = 3;

/** The story of a goal while it happens. Newest first, so the last thing written is the first thing seen. */
export const EntryLog = ({ goal }: { goal: Goal }) => {
  const t = useT(strings);
  const [text, setText] = useState("");
  const [day, setDay] = useState<string>(Day.today());
  const [saving, setSaving] = useState(false);
  const [all, setAll] = useState(false);
  const [removing, setRemoving] = useState<Entry | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const saved = await GoalCommands.addEntry(goal.id, { writtenOn: LocalDate(day), text });
    setSaving(false);
    if (!saved) return;
    setText("");
    setDay(Day.today());
  };

  const canShowMore = goal.entries.length > FEW && !all;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold text-lg">{t("entries.title")}</h2>
      <form onSubmit={submit} className="flex flex-col gap-2.5">
        <TextArea
          rows={2}
          required
          maxLength={4000}
          aria-label={t("entries.label")}
          placeholder={t("entries.label")}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        {text.trim() !== "" && (
          <div className="flex items-center gap-2.5">
            <TextInput
              type="date"
              required
              aria-label={t("entries.day")}
              className="min-w-0 flex-1"
              max={Day.today()}
              value={day}
              onChange={(event) => setDay(event.target.value)}
            />
            <Button type="submit" className="min-h-13 px-6 text-base" disabled={saving}>
              {saving ? t("common.saving") : t("entries.add")}
            </Button>
          </div>
        )}
      </form>
      {goal.entries.length > 0 && (
        <ol className="flex flex-col">
          {goal.entries
            .toReversed()
            .slice(0, all ? undefined : FEW)
            .map((entry) => (
              <li key={entry.id} className="flex items-start gap-3 border-line border-b py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-muted text-sm">{Day.near(entry.writtenOn)}</p>
                  <p className="whitespace-pre-line break-words text-base leading-relaxed">{entry.text}</p>
                </div>
                <button
                  type="button"
                  aria-label={t("entries.remove", { day: Day.near(entry.writtenOn) })}
                  onClick={() => setRemoving(entry)}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-fog"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    className="size-4 stroke-2 stroke-current"
                    strokeLinecap="round"
                  >
                    <path d="M3 3l10 10M13 3L3 13" />
                  </svg>
                </button>
              </li>
            ))}
        </ol>
      )}
      {canShowMore && (
        <Button kind="quiet" className="self-start" onClick={() => setAll(true)}>
          {t("entries.more", { count: goal.entries.length })}
        </Button>
      )}
      <ConfirmDialog
        open={removing !== null}
        title={t("entries.removeTitle")}
        text={removing?.text.slice(0, 140) ?? ""}
        confirm={t("entries.removeConfirm")}
        cancel={t("common.cancel")}
        onConfirm={() => {
          if (removing) void GoalCommands.removeEntry(goal.id, removing.id);
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      />
    </section>
  );
};
