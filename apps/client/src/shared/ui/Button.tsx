import type { ComponentProps } from "react";
import { Link } from "wouter";
import { cn } from "#shared/lib";

type Kind = "primary" | "outline" | "quiet" | "danger";

const KINDS: Record<Kind, string> = {
  primary: "bg-lichen text-ink hover:bg-[#cde254]",
  outline: "border-2 border-current bg-transparent hover:bg-fog/40",
  quiet: "px-0 font-semibold text-pine hover:underline",
  danger: "px-0 font-semibold text-danger hover:underline",
};

const look = (kind: Kind, className?: string): string => {
  const isText = kind === "quiet" || kind === "danger";
  return cn(
    "inline-flex min-h-14 shrink-0 items-center justify-center gap-3 rounded-full px-7 text-center font-semibold text-lg transition-colors disabled:opacity-60",
    isText && "min-h-11 text-base",
    KINDS[kind],
    className,
  );
};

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
