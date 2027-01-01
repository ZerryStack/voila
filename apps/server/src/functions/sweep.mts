import type { Config } from "@netlify/functions";
import { register } from "#di/register";
import { sweep } from "#workflows/sweep.workflow";

register();

export default async (): Promise<void> => {
  const removed = await sweep();
  console.log(`Swept ${removed.challenges} challenges and ${removed.sessions} sessions.`);
};

/** 09:00 UTC every day. */
export const config: Config = { schedule: "0 9 * * *" };
