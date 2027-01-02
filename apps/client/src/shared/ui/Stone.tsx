import type { CSSProperties, ReactNode } from "react";
import { cn } from "#shared/lib";
import styles from "#shared/ui/Stone.module.css";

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
    className={cn(styles.stone, styles[shape], className)}
  >
    {children}
  </span>
);
