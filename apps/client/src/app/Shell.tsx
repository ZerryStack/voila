import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { strings } from "#app/language";
import styles from "#app/Shell.module.css";
import { AccessCommands } from "#features/access";
import { SyncBanner } from "#features/sync";
import { useT } from "#shared/hooks";
import { Clock, cn } from "#shared/lib";

/** The bar every screen shares: along the bottom on a phone, along the top on anything wider. */
export const Shell = ({ children }: { children: ReactNode }) => {
  const t = useT(strings);
  const [path] = useLocation();
  const items = [
    { href: "/", label: t("nav.home"), active: path === "/" },
    { href: "/timeline", label: t("nav.timeline"), active: path === "/timeline" },
    { href: "/goals/new", label: t("nav.add"), active: path === "/goals/new", add: true },
    { href: `/year/${Clock.now().getFullYear()}`, label: t("nav.year"), active: path.startsWith("/year") },
    { href: "/settings", label: t("nav.settings"), active: path === "/settings" },
  ];
  return (
    <div className={styles.shell}>
      <div className="flex flex-1 flex-col">
        <SyncBanner onUnlock={() => void AccessCommands.unlock()} />
        {children}
      </div>
      <nav aria-label={t("nav.label")} className={styles.bar}>
        <span className={styles.name}>Voilà</span>
        {items.map(({ href, label, active, add }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(styles.item, add && styles.add)}
          >
            {add ? (
              <>
                <svg aria-hidden="true" viewBox="0 0 22 22" className={styles.plus}>
                  <path d="M11 3v16M3 11h16" />
                </svg>
                <span className="sr-only md:not-sr-only">{label}</span>
              </>
            ) : (
              label
            )}
          </Link>
        ))}
      </nav>
    </div>
  );
};
