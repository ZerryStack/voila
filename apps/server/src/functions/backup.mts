import type { Config } from "@netlify/functions";
import { register } from "#di/register";
import { backUp } from "#workflows/backup.workflow";

register();

export default async (): Promise<void> => {
  const { goals, backupsRemoved, filesRemoved } = await backUp();
  console.log(`Backed up ${goals} goals. Removed ${backupsRemoved} old backups and ${filesRemoved} unused files.`);
};

/** Every day, just after the sweep, while the database is still awake. */
export const config: Config = { schedule: "5 9 * * *" };
