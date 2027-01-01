import { strings } from "#features/goals/language";
import { useT } from "#shared/hooks";
import { ButtonLink, Screen } from "#shared/ui";

export const GoalNotFound = () => {
  const t = useT(strings);
  return (
    <Screen title={t("goal.missing")}>
      <p className="text-base text-muted">{t("goal.missingText")}</p>
      <ButtonLink href="/" className="self-start">
        {t("goal.home")}
      </ButtonLink>
    </Screen>
  );
};
