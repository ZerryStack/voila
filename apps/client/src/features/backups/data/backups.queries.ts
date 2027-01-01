import { useQuery } from "@tanstack/react-query";
import type { LocalDate } from "@voila/types";
import { request } from "#shared/api";

/** The days there is a backup of, newest first. */
export const useBackupDays = () =>
  useQuery({ queryKey: ["backups"], queryFn: () => request<LocalDate[]>("GET", "/backups") });
