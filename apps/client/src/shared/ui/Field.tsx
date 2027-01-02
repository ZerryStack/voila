import type { ComponentProps, ReactNode } from "react";
import { cn } from "#shared/lib";
import styles from "#shared/ui/Field.module.css";

export const Field = ({ label, children, className }: { label: string; children: ReactNode; className?: string }) => (
  // biome-ignore lint/a11y/noLabelWithoutControl: the control is the child, which the label wraps.
  <label className={cn(styles.field, className)}>
    {label}
    {children}
  </label>
);

export const TextInput = ({ className, ...props }: ComponentProps<"input">) => (
  <input className={cn(styles.box, styles.line, className)} {...props} />
);

export const TextArea = ({ className, ...props }: ComponentProps<"textarea">) => (
  <textarea rows={3} className={cn(styles.box, styles.lines, className)} {...props} />
);
