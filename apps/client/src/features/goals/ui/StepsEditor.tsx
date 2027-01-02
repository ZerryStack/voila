import { GoalRules } from "@voila/domain";
import type { StepId } from "@voila/types";
import { strings } from "#features/goals/language";
import { useT } from "#shared/hooks";
import { Button, TextInput } from "#shared/ui";

export interface StepDraft {
  /** Tells rows apart while editing. A new step has no ID yet. */
  key: string;
  id: StepId | null;
  text: string;
}

/** Just added, and waiting for its text. */
const isBlank = (step: StepDraft): boolean => step.id === null && step.text === "";

export const newStep = (): StepDraft => ({ key: crypto.randomUUID(), id: null, text: "" });

export const StepsEditor = ({ steps, onChange }: { steps: StepDraft[]; onChange: (steps: StepDraft[]) => void }) => {
  const t = useT(strings);
  const hasRoom = GoalRules.hasRoomForStep(steps);

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-semibold text-base">{t("form.steps")}</legend>
      {steps.map((step, index) => (
        <div key={step.key} className="flex items-center gap-2">
          <TextInput
            aria-label={t("form.step", { number: index + 1 })}
            value={step.text}
            maxLength={200}
            autoFocus={isBlank(step)}
            onChange={(event) =>
              onChange(steps.map((other) => (other.key === step.key ? { ...other, text: event.target.value } : other)))
            }
          />
          <button
            type="button"
            aria-label={t("form.removeStep", { number: index + 1 })}
            onClick={() => onChange(steps.filter((other) => other.key !== step.key))}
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
        </div>
      ))}
      {hasRoom && (
        <Button kind="quiet" className="self-start" onClick={() => onChange([...steps, newStep()])}>
          {t("form.addStep")}
        </Button>
      )}
    </fieldset>
  );
};
