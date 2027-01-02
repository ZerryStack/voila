/** How many days before its target a goal gets a mention. 0 is the day itself. */
const DAYS_BEFORE = [7, 1, 0] as const;
/** Words for these are keyed by it, so adding a day doesn't compile until it has some. */
export type ReminderDay = (typeof DAYS_BEFORE)[number];

export const ReminderRules = { DAYS_BEFORE } as const;
