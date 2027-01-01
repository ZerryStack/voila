import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const merge = extendTailwindMerge({ extend: { theme: { radius: ["stone-a", "stone-b"] } } });

/** Joins class names. When two set the same thing, the later one wins. */
export const cn = (...values: ClassValue[]): string => merge(clsx(values));
