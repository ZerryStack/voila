import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { strings } from "#app/language";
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
    <div className="flex min-h-dvh flex-col md:flex-col-reverse">
      <div className="flex flex-1 flex-col">
        <SyncBanner onUnlock={() => void AccessCommands.unlock()} />
        {children}
      </div>
      <nav
        aria-label={t("nav.label")}
        className="sticky bottom-0 z-5 flex items-center justify-between border-line border-t bg-white px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:static md:gap-8 md:border-t-0 md:border-b md:px-8 md:py-3"
      >
        <span className="hidden font-bold font-display text-2xl md:mr-auto md:block">Voilà</span>
        {items.map(({ href, label, active, add }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-12 min-w-16 items-center justify-center text-muted text-sm hover:text-ink md:min-w-0 md:text-base",
              active && "font-semibold text-ink",
              add && "min-w-13 rounded-full bg-lichen font-semibold text-ink hover:bg-[#cde254] md:order-last md:px-6",
            )}
          >
            {add ? (
              <>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 22 22"
                  className="size-5.5 stroke-[2.4] stroke-current md:hidden"
                  strokeLinecap="round"
                >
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
