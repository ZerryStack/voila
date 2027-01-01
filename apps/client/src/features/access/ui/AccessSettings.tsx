import { LockAfterSchema, type Passkey } from "@voila/types";
import { type ReactNode, useState } from "react";
import { AccessCommands } from "#features/access/application";
import { useAccessSettings, usePasskeys } from "#features/access/data";
import { strings } from "#features/access/language";
import { useT } from "#shared/hooks";
import { Day } from "#shared/lib";
import { Button, ConfirmDialog, Screen, SegmentedControl } from "#shared/ui";

/** `online` is whether the server would answer. `children` is where the app puts settings that belong to other features, which this one knows nothing about. */
export const AccessSettings = ({ online = true, children }: { online?: boolean; children?: ReactNode }) => {
  const t = useT(strings);
  const { data: passkeys = [] } = usePasskeys();
  const { data: settings } = useAccessSettings();
  const [removing, setRemoving] = useState<Passkey | null>(null);
  const [adding, setAdding] = useState(false);

  const add = async () => {
    setAdding(true);
    await AccessCommands.addPasskey();
    setAdding(false);
  };

  return (
    <Screen title={t("settings.title")} className="gap-8">
      {online ? (
        <>
          <section>
            <h2 className="mb-1 font-semibold text-lg">{t("settings.passkeys")}</h2>
            <ul>
              {passkeys.map((passkey) => (
                <li key={passkey.id} className="flex min-h-17 items-center justify-between gap-4 border-line border-b">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-base">{passkey.label}</span>
                    <span className="block text-muted text-sm">
                      {passkey.lastUsedAt
                        ? t("settings.used", {
                            day: Day.long(Day.of(passkey.lastUsedAt)),
                          })
                        : t("settings.never")}
                    </span>
                  </span>
                  {passkeys.length > 1 && (
                    <Button
                      kind="danger"
                      aria-label={t("settings.removeLabel", { label: passkey.label })}
                      onClick={() => setRemoving(passkey)}
                    >
                      {t("settings.remove")}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            <Button kind="quiet" className="mt-2" disabled={adding} onClick={() => void add()}>
              {t("settings.add")}
            </Button>
            <p className="text-muted text-sm">{t("settings.addText")}</p>
          </section>
          <section className="flex flex-col gap-2.5">
            <h2 className="font-semibold text-lg">{t("settings.lockAfter")}</h2>
            {settings && (
              <SegmentedControl
                label={t("settings.lockAfter")}
                value={settings.lockAfter}
                options={LockAfterSchema.options.map((value) => ({ value, label: t(`settings.after.${value}`) }))}
                onChange={(lockAfter) => void AccessCommands.setLockAfter(lockAfter)}
              />
            )}
          </section>
          {children}
        </>
      ) : (
        <p className="text-base text-muted">{t("settings.needsServer")}</p>
      )}
      <Button kind="outline" className="mt-auto" onClick={() => void AccessCommands.lock()}>
        {t("settings.lock")}
      </Button>
      <ConfirmDialog
        open={removing !== null}
        title={t("settings.removeTitle")}
        text={t("settings.removeText", { label: removing?.label ?? "" })}
        confirm={t("settings.removeConfirm")}
        cancel={t("settings.cancel")}
        onConfirm={() => {
          if (removing) void AccessCommands.removePasskey(removing.id);
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      />
    </Screen>
  );
};
