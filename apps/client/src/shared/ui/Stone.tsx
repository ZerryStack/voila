import type { CSSProperties, ReactNode } from "react";
import { cn } from "#shared/lib";

interface Props {
  /** Two outlines, so neighbors in a pile don't look stamped from one mold. */
  shape?: "a" | "b";
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/** The shape everything in Voilà is built from. With nothing inside, it is decoration. */
export const Stone = ({ shape = "a", className, style, children }: Props) => (
  <span
    aria-hidden={children === undefined ? true : undefined}
    style={style}
    className={cn(
      "flex shrink-0 items-center justify-center",
      shape === "a" ? "rounded-stone-a" : "rounded-stone-b",
      className,
    )}
  >
    {children}
  </span>
);
