import type { ComponentProps } from "react";
import { Link } from "wouter";
import { cn } from "#shared/lib";
import styles from "#shared/ui/Button.module.css";

/** primary: the one thing to do here. destroy: the same, for something that can't be undone. */
type Kind = "primary" | "destroy" | "outline" | "quiet" | "danger";

const look = (kind: Kind, className?: string): string => cn(styles.button, styles[kind], className);

export const Button = ({ kind = "primary", className, ...props }: ComponentProps<"button"> & { kind?: Kind }) => (
  <button type="button" className={look(kind, className)} {...props} />
);

interface ButtonLinkProps {
  href: string;
  kind?: Kind;
  className?: string;
  children: React.ReactNode;
}

export const ButtonLink = ({ kind = "primary", className, href, children }: ButtonLinkProps) => (
  <Link href={href} className={look(kind, className)}>
    {children}
  </Link>
);
