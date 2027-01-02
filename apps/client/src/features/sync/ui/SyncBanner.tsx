import { useEffect, useState } from "react";
import { type SyncNotice, SyncView } from "#features/sync/domain";
import { strings } from "#features/sync/language";
import { useConnection } from "#shared/api";
import { useT } from "#shared/hooks";
import { SyncStatus, useSyncStatus } from "#shared/sync";
import { Vault } from "#shared/vault";

/** Most changes are confirmed before anyone could read that they weren't. */
const PATIENCE = 1500;

const ACTION = "flex min-h-11 shrink-0 items-center rounded-full px-4 font-semibold text-base hover:underline";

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
  const notice = SyncView.notice({ ...useConnection(), waiting, kept: Vault.isOpen() });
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
        <div key={id} role="alert" className="flex items-center gap-3 bg-danger py-2 pr-2 pl-6 text-white">
          <p className="min-w-0 flex-1 break-words text-base">
            <strong className="font-semibold">{about ? t("problemAbout", { about }) : t("problem")}.</strong> {message}
          </p>
          <button type="button" className={ACTION} onClick={() => void SyncStatus.dismiss(id)}>
            {t("dismiss")}
          </button>
        </div>
      ))}
      {showNotice && (
        <div role="status" className="flex min-h-11 items-center gap-3 bg-pine-deep py-1.5 pr-2 pl-6 text-white">
          <p className="min-w-0 flex-1 text-sm">
            {words(t, notice)} {notice.keepOpen && t("keepOpen")}
          </p>
          {notice.kind === "unlock" && (
            <button type="button" className={`${ACTION} text-lichen`} onClick={onUnlock}>
              {t("unlockAction")}
            </button>
          )}
        </div>
      )}
    </section>
  );
};
