import { expect, test } from "bun:test";
import { FileIdSchema } from "@voila/types";
import { FileRules } from "#rules/file.rules";

const now = new Date("2027-01-01T12:00:00Z");

test("a file's ID is a valid one, and remembers when it was added", () => {
  const id = FileRules.newId(now);
  expect(FileIdSchema.safeParse(id).success).toBe(true);
  expect(FileRules.addedAt(id)).toEqual(now);
});

test("a file is known by how it starts, not by what it is called", () => {
  expect(FileRules.typeOf(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
  expect(FileRules.typeOf(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  expect(FileRules.typeOf(new Uint8Array())).toBeNull();
});
