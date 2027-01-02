import { type FormEvent, useState } from "react";
import { AccessCommands } from "#features/access/application";
import { strings } from "#features/access/language";
import styles from "#features/access/ui/LockScreen.module.css";
import { useT } from "#shared/hooks";
import { Button, Field, Stone, TextInput } from "#shared/ui";

const FaceIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 26 26" className={styles.face} strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 8V5a3 3 0 0 1 3-3h3M18 2h3a3 3 0 0 1 3 3v3M24 18v3a3 3 0 0 1-3 3h-3M8 24H5a3 3 0 0 1-3-3v-3M8.500 9v2M17.500 9v2M13 9v5h-1.500M9 17.500c2.300 2 5.700 2 8 0" />
  </svg>
);

interface Props {
  setup?: boolean;
  /** The server can't be reached, but something is kept on this device. */
  offline?: boolean;
  supported?: boolean;
}

/** What everyone else sees. It says nothing about what is inside. */
export const LockScreen = ({ setup = false, offline = false, supported = AccessCommands.canUsePasskeys() }: Props) => {
  const t = useT(strings);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const open = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    await (setup ? AccessCommands.setUp(code) : AccessCommands.unlock());
    setBusy(false);
  };

  return (
    <main className={styles.screen}>
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col">
        <h1 className="font-bold font-display text-6xl leading-none">Voilà</h1>
        <p className="mt-3 text-lg text-pine-text">
          {setup ? t("setup.text") : offline ? t("openOffline") : t("private")}
        </p>
        <div className="flex flex-1 flex-col items-center justify-center py-8" aria-hidden="true">
          <Stone className={styles.top} />
          <Stone shape="b" className={styles.middle} />
          <Stone className={styles.bottom} />
          <div className={styles.ground} />
        </div>
        {supported ? (
          <form onSubmit={open} className="flex flex-col gap-4">
            {setup && (
              <Field label={t("setup.code")}>
                <TextInput
                  required
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                />
              </Field>
            )}
            <Button type="submit" disabled={busy} className="min-h-15">
              <FaceIcon />
              {busy ? t("unlocking") : setup ? t("setup.action") : t("unlock")}
            </Button>
          </form>
        ) : (
          <p className={styles.unsupported}>{t("unsupported")}</p>
        )}
      </div>
    </main>
  );
};
