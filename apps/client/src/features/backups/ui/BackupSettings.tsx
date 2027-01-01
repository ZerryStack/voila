import { BackupRules } from "@voila/domain";
import type { LocalDate } from "@voila/types";
import { useState } from "react";
import { BackupCommands } from "#features/backups/application";
import { useBackupDays } from "#features/backups/data";
import { strings } from "#features/backups/language";
import { useT } from "#shared/hooks";
import { cn, Day } from "#shared/lib";
import { Button, ConfirmDialog } from "#shared/ui";

const FEW = 3;

export const BackupSettings = () => {
  const t = useT(strings);
  const { data: days } = useBackupDays();
  const [busy, setBusy] = useState<"download" | "import" | null>(null);
  const [all, setAll] = useState(false);
  const [restoring, setRestoring] = useState<LocalDate | null>(null);

  const run = async (name: "download" | "import", work: () => Promise<unknown>) => {
    setBusy(name);
    await work();
    setBusy(null);
  };

  const canShowMore = days !== undefined && days.length > FEW && !all;

  return (
    <>
      <section>
        <h2 className="font-semibold text-lg">{t("title")}</h2>
        <Button kind="quiet" disabled={busy !== null} onClick={() => void run("download", BackupCommands.download)}>
          {busy === "download" ? t("downloading") : t("download")}
        </Button>
        <p className="mb-3 text-muted text-sm">{t("downloadText")}</p>
        <label
          className={cn(
            "inline-flex min-h-11 cursor-pointer items-center font-semibold text-base text-pine hover:underline has-focus-visible:outline-3 has-focus-visible:outline-edge",
            busy && "opacity-60",
          )}
        >
          <input
            type="file"
            accept=".zip,.json,application/zip,application/json"
            disabled={busy !== null}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void run("import", () => BackupCommands.importFile(file));
            }}
          />
          {busy === "import" ? t("importing") : t("import")}
        </label>
        <p className="text-muted text-sm">{t("importText")}</p>
      </section>
      <section>
        <h2 className="font-semibold text-lg">{t("backups")}</h2>
        <p className="text-muted text-sm">{t("backupsText", { days: BackupRules.KEPT_DAYS })}</p>
        {days?.length === 0 && <p className="pt-2 text-base">{t("none")}</p>}
        <ul>
          {days?.slice(0, all ? undefined : FEW).map((day) => (
            <li key={day} className="flex min-h-14 items-center justify-between gap-4 border-line border-b">
              <span className="text-base">{Day.near(day)}</span>
              <Button
                kind="quiet"
                aria-label={t("restoreLabel", { day: Day.near(day) })}
                onClick={() => setRestoring(day)}
              >
                {t("restore")}
              </Button>
            </li>
          ))}
        </ul>
        {canShowMore && (
          <Button kind="quiet" onClick={() => setAll(true)}>
            {t("more", { count: days.length })}
          </Button>
        )}
      </section>
      <ConfirmDialog
        open={restoring !== null}
        kind="safe"
        title={t("restoreTitle")}
        text={t("restoreText", { day: restoring ? Day.near(restoring) : "" })}
        confirm={t("restoreConfirm")}
        cancel={t("cancel")}
        onConfirm={() => {
          if (restoring) void BackupCommands.restore(restoring);
          setRestoring(null);
        }}
        onCancel={() => setRestoring(null)}
      />
    </>
  );
};
