import { z } from "zod";
import type { Brand } from "#ids";

/** A calendar day the person picked, as YYYY-MM-DD. It has no time and no time zone. */
export type LocalDate = Brand<string, "LocalDate">;
export const LocalDate = (value: string): LocalDate => value as LocalDate;
export const LocalDateSchema = z.iso.date("Pick a real date.").transform(LocalDate);

/** A moment in time, as an ISO string in UTC. */
export const InstantSchema = z.iso.datetime();
export type Instant = z.infer<typeof InstantSchema>;
