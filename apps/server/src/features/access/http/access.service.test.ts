import { beforeEach, expect, test } from "bun:test";
import { inject } from "#di";
import { accessRepoToken } from "#features/access/domain";
import { AccessService } from "#features/access/http/access.service";
import { write } from "#shared/database";
import { setupDatabase } from "#testing";

const now = new Date("2027-01-01T12:00:00Z");
const credential = (id: string) => ({ credentialId: id, publicKey: "k", counter: 0, transports: [] });

beforeEach(() => setupDatabase(now));

test("removing both passkeys at the same moment leaves one", async () => {
  const access = inject(accessRepoToken);
  await write(() => access.createOwner("1_hour", now));
  const phone = await write(() => access.addPasskey(credential("phone"), "iPhone", now));
  const backup = await write(() => access.addPasskey(credential("backup"), "Backup", now));
  const results = await Promise.allSettled([phone, backup].map(({ id }) => AccessService.removePasskey(id)));
  expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
  expect(await access.listPasskeys()).toHaveLength(1);
});
