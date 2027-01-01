import { expect, test } from "bun:test";
import { type SyncFacts, SyncView } from "#features/sync/domain/sync.view-model";

const facts: SyncFacts = { reachable: true, session: true, waiting: 0, kept: true };
const notice = (over: Partial<SyncFacts>) => SyncView.notice({ ...facts, ...over });

test("when everything is in sync there is nothing to say", () => {
  expect(notice({})).toBeNull();
});

test("being offline comes before anything else", () => {
  expect(notice({ reachable: false, session: false, waiting: 2 })).toEqual({
    kind: "offline",
    waiting: 2,
    keepOpen: false,
  });
});

test("back online without a session, Face ID is needed", () => {
  expect(notice({ session: false })?.kind).toBe("unlock");
});

test("changes that can't be kept here come with a warning", () => {
  expect(notice({ waiting: 1, kept: false })).toEqual({ kind: "sending", waiting: 1, keepOpen: true });
  expect(notice({ reachable: false, kept: false })?.keepOpen).toBe(false);
});
