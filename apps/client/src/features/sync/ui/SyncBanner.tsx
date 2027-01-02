import { useEffect, useState } from "react";
import { type SyncNotice, SyncView } from "#features/sync/domain";
import { strings } from "#features/sync/language";
import styles from "#features/sync/ui/SyncBanner.module.css";
import { useConnection } from "#shared/api";
import { DeviceStore } from "#shared/device-store";
import { useT } from "#shared/hooks";
import { cn } from "#shared/lib";
import { SyncStatus, useSyncStatus } from "#shared/sync";

/** Most changes are confirmed before anyone could read that they weren't. */
const PATIENCE = 1500;

const words = (t: typeof strings.t, notice: SyncNotice) => {
  const count = notice.waiting;
  if (notice.kind === "sending") return t("sending", { count });
  if (notice.kind === "offline") return count > 0 ? t("offlineWaiting", { count }) : t("offline");
  return count > 0 ? t("unlockWaiting", { count }) : t("unlock");
};

/** Says when this device and the server don't agree yet, and what, if anything, to do about it. */
export const SyncBanner = ({ onUnlock }: { onUnlock: () => void }) => {
  const t = useT(strings);
  const { waiting, problems } = useSyncStatus();
  const notice = SyncView.notice({ ...useConnection(), waiting, kept: DeviceStore.isKept() });
  const sending = notice?.kind === "sending";
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    setSlow(false);
    if (!sending) return;
    const timer = setTimeout(() => setSlow(true), PATIENCE);
    return () => clearTimeout(timer);
  }, [sending]);

  const showNotice = notice !== null && (!sending || slow);

  return (
    <section aria-label={t("label")} className="contents">
      {problems.map(({ id, about, message }) => (
        <div key={id} role="alert" className={cn(styles.banner, styles.problem)}>
          <p className="min-w-0 flex-1 break-words text-base">
            <strong className="font-semibold">{about ? t("problemAbout", { about }) : t("problem")}.</strong> {message}
          </p>
          <button type="button" className={styles.action} onClick={() => void SyncStatus.dismiss(id)}>
            {t("dismiss")}
          </button>
        </div>
      ))}
      {showNotice && (
        <div role="status" className={cn(styles.banner, styles.notice)}>
          <p className="min-w-0 flex-1 text-sm">
            {words(t, notice)} {notice.keepOpen && t("keepOpen")}
          </p>
          {notice.kind === "unlock" && (
            <button type="button" className={styles.action} onClick={onUnlock}>
              {t("unlockAction")}
            </button>
          )}
        </div>
      )}
    </section>
  );
};
