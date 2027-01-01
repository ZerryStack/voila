import { faker } from "@faker-js/faker";
import {
  type Area,
  AreaSchema,
  type Entry,
  EntryId,
  type Goal,
  GoalId,
  LocalDate,
  type Passkey,
  PasskeyId,
  type Photo,
  PhotoId,
  type Step,
  StepId,
} from "@voila/types";
import { format, subDays } from "date-fns";

/** Stories happen on this day, so they look the same on any other. */
export const TODAY = new Date(2026, 11, 12, 10, 0);

/** The same seed gives the same goals every time, so two sets of screenshots can be compared. */
export const SEED = 2026;
faker.seed(SEED);
faker.setDefaultRefDate(TODAY);

const day = (date: Date): LocalDate => LocalDate(format(date, "yyyy-MM-dd"));

/** Something a person might really aim for in this area of life. */
const TITLES: Record<Area, () => string> = {
  health: () => `Run ${faker.number.int({ min: 3, max: 42 })} km`,
  learning: () => `Read ${faker.book.title()}`,
  home: () => `Cook ${faker.food.dish()}`,
  money: () => `Save ${faker.finance.amount({ min: 200, max: 9000, dec: 0, symbol: "$", autoFormat: true })}`,
  work: () => `Launch ${faker.commerce.productName()}`,
  life: () => `Visit ${faker.location.country()}`,
};

let lastId = 1000;

export const makeStep = (over: Partial<Step> = {}): Step => ({
  id: StepId(faker.string.uuid()),
  text: faker.word.words({ count: { min: 2, max: 4 } }),
  done: false,
  ...over,
});

export const makeEntry = (over: Partial<Entry> = {}): Entry => ({
  id: EntryId(faker.string.uuid()),
  writtenOn: day(faker.date.recent({ days: 60 })),
  text: faker.lorem.sentence({ min: 4, max: 16 }),
  ...over,
});

export const makePhoto = (over: Partial<Photo> = {}): Photo => ({
  id: PhotoId(`${faker.date.recent({ days: 300 }).getTime()}-${faker.string.uuid()}`),
  ...faker.helpers.arrayElement([
    { width: 1600, height: 1200 },
    { width: 1200, height: 1600 },
  ]),
  ...over,
});

/** A goal in progress. Pass what the test or story is about, and let the rest be made up. */
export const makeGoal = (over: Partial<Goal> = {}): Goal => {
  const area = over.area ?? faker.helpers.arrayElement(AreaSchema.options);
  return {
    id: GoalId(faker.string.uuid()),
    title: TITLES[area](),
    area,
    why: "",
    targetOn: null,
    finishedOn: null,
    note: "",
    someday: false,
    counter: null,
    steps: [],
    entries: [],
    photos: [],
    createdAt: subDays(TODAY, 300).toISOString(),
    ...over,
  };
};

/** A goal finished some time in `year`, with a note. */
export const makeFinishedGoal = ({ year = 2026, ...over }: Partial<Goal> & { year?: number } = {}): Goal =>
  makeGoal({
    finishedOn: day(faker.date.between({ from: new Date(year, 0, 1), to: new Date(year, 11, 10) })),
    note: faker.lorem.sentence({ min: 4, max: 12 }),
    ...over,
  });

export const makePasskey = (over: Partial<Passkey> = {}): Passkey => ({
  id: PasskeyId(++lastId),
  label: faker.helpers.arrayElement(["iPhone", "iPad", "Mac"]),
  createdAt: subDays(TODAY, 300).toISOString(),
  lastUsedAt: faker.date.recent({ days: 20 }).toISOString(),
  ...over,
});
