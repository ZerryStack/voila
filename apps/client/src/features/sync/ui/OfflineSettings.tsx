import { strings } from "#features/sync/language";
import { useT } from "#shared/hooks";
import { Vault } from "#shared/vault";

/** Whether this device could be opened without a connection. */
export const OfflineSettings = ({ kept = Vault.isOpen() }: { kept?: boolean }) => {
  const t = useT(strings);
  return (
    <section>
      <h2 className="font-semibold text-lg">{t("settings.title")}</h2>
      <p className="text-base text-muted">{kept ? t("settings.on") : t("settings.off")}</p>
    </section>
  );
};
