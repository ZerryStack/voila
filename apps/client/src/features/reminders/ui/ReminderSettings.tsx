import { ReminderRules } from "@voila/domain";
import { useState } from "react";
import { ReminderCommands } from "#features/reminders/application";
import { useReminders } from "#features/reminders/data";
import { strings } from "#features/reminders/language";
import { useT } from "#shared/hooks";
import { Button } from "#shared/ui";

export const ReminderSettings = () => {
  const t = useT(strings);
  const { data } = useReminders();
  const days = new Intl.ListFormat("en").format(ReminderRules.DAYS_BEFORE.map((day) => t(`day.before${day}`)));
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    await work();
    setBusy(false);
  };

  return (
    <section>
      <h2 className="font-semibold text-lg">{t("title")}</h2>
      <p className="text-muted text-sm">{t("text", { days })}</p>
      {data?.state === "off" && (
        <Button kind="quiet" disabled={busy} onClick={() => void run(() => ReminderCommands.turnOn(data.publicKey))}>
          {busy ? t("turningOn") : t("turnOn")}
        </Button>
      )}
      {data?.state === "on" && (
        <div className="flex items-center justify-between gap-4">
          <p className="text-base">{t("on")}</p>
          <Button kind="quiet" disabled={busy} onClick={() => void run(ReminderCommands.turnOff)}>
            {t("turnOff")}
          </Button>
        </div>
      )}
      {(data?.state === "blocked" || data?.state === "add_to_home_screen" || data?.state === "unsupported") && (
        <p className="pt-2 text-base">{t(data.state)}</p>
      )}
    </section>
  );
};
