import type { Config } from "@netlify/functions";
import { register } from "#di/register";
import { remind } from "#workflows/remind.workflow";

register();

export default async (): Promise<void> => {
  const { sent, gone, failed } = await remind();
  console.log(`Sent ${sent} reminders. ${gone} devices are gone, and ${failed} could not be reached.`);
};

/** 15:00 UTC every day: 9 in the morning in Chicago, 10 in summer. */
export const config: Config = { schedule: "0 15 * * *" };
