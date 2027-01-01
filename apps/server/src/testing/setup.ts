import { afterAll, beforeAll } from "bun:test";
import { startDatabase, stopDatabase } from "#testing/database";

beforeAll(startDatabase, 180_000);
afterAll(stopDatabase, 60_000);
