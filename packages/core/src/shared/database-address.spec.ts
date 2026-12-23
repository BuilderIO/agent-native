import { expect, it } from "vitest";

import { isPgliteUrl, isUsableDatabaseUrl } from "./database-address.js";

it.each([
  ["postgres://db.example/app", true, false],
  ["PostgreSQL://user@db.example:5432/app", true, false],
  ["pglite:example-path", true, true],
  ["PGLITE:memory", true, true],
  ["postgres://", false, false],
  ["postgresql://db.example:port/app", false, false],
  ["https://example.invalid", false, false],
  ["see postgres://db.example/app", false, false],
  ["db.example/app", false, false],
  ["", false, false],
])("reads %s", (value, usable, local) => {
  expect(isUsableDatabaseUrl(value)).toBe(usable);
  expect(isPgliteUrl(value)).toBe(local);
});
