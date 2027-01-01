import { type ReactNode, useEffect } from "react";
import { AccessCommands } from "#features/access/application";
import { useVisit } from "#features/access/data";
import { AccessEntity } from "#features/access/domain";
import { strings } from "#features/access/language";
import { LockScreen } from "#features/access/ui/LockScreen";
import { Connection, SessionEnd } from "#shared/api";
import { useT } from "#shared/hooks";
import { Clock } from "#shared/lib";
import { Button } from "#shared/ui";

/** Shows the lock until the server says we are in, and again the moment we aren't. */
export const AccessGate = ({ children }: { children: ReactNode }) => {
  const t = useT(strings);
  const { data: status, isError, refetch } = useVisit();

  useEffect(() => SessionEnd.listen(AccessCommands.sessionEnded), []);

  // Opened without the server: ask again whenever it may be back.
  const live = status?.session === "live";
  useEffect(() => (live ? undefined : Connection.onWake(() => void refetch())), [live, refetch]);

  useEffect(() => {
    if (!status) return;
    const check = () => {
      const timeIsUp = AccessEntity.locksIn(status, Clock.now()) === 0;
      if (timeIsUp) void AccessCommands.lock();
    };
    const wait = AccessEntity.locksIn(status, Clock.now());
    const timer = wait === null ? undefined : setTimeout(check, wait);
    // Phones stop timers in the background, so look at the time again on the way back.
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [status]);

  if (isError) {
    return (
      <main className="flex min-h-dvh flex-col items-start justify-center gap-6 bg-pine px-6 text-white">
        <h1 className="font-bold font-display text-3xl">{t("offline")}</h1>
        <Button onClick={() => void refetch()}>{t("retry")}</Button>
      </main>
    );
  }
  if (!status) return <div className="min-h-dvh bg-pine" />;
  if (status.state !== "signed_in")
    return <LockScreen setup={status.state === "needs_setup"} offline={status.session === "unreachable"} />;
  return children;
};
