import type { ReactNode } from "react";
import { cn } from "#shared/lib";

/** One readable column with a heading. */
export const Screen = ({ title, children, className }: { title: string; children: ReactNode; className?: string }) => (
  <main className={cn("mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-6 pt-12 pb-10", className)}>
    <h1 className="font-bold font-display text-4xl leading-tight">{title}</h1>
    {children}
  </main>
);
