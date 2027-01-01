import type { ComponentProps, ReactNode } from "react";
import { cn } from "#shared/lib";

const BOX =
  "w-full min-w-0 appearance-none rounded-2xl border-[1.5px] border-edge bg-white px-3.5 text-base text-ink placeholder:text-muted";

export const Field = ({ label, children, className }: { label: string; children: ReactNode; className?: string }) => (
  // biome-ignore lint/a11y/noLabelWithoutControl: the control is the child, which the label wraps.
  <label className={cn("flex min-w-0 flex-col gap-2 font-semibold text-base", className)}>
    {label}
    {children}
  </label>
);

export const TextInput = ({ className, ...props }: ComponentProps<"input">) => (
  <input className={cn(BOX, "h-13 font-normal", className)} {...props} />
);

export const TextArea = ({ className, ...props }: ComponentProps<"textarea">) => (
  <textarea rows={3} className={cn(BOX, "resize-none py-3 font-normal leading-normal", className)} {...props} />
);
