import { expect, test } from "bun:test";
import { PhotoInfo } from "#features/goals/domain/photo.value-objects";

test.each([
  [
    { width: 4032, height: 3024 },
    { width: 1600, height: 1200 },
  ],
  [
    { width: 3024, height: 4032 },
    { width: 1200, height: 1600 },
  ],
  [
    { width: 800, height: 600 },
    { width: 800, height: 600 },
  ],
  [
    { width: 20_000, height: 2 },
    { width: 1600, height: 1 },
  ],
])("%o is sent as %o", (size, sent) => {
  expect(PhotoInfo.fit(size)).toEqual(sent);
});
