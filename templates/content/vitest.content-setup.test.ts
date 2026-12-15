// @vitest-environment happy-dom

import { expect, test } from "vitest";

test("uses the Content test response for expected browser requests", async () => {
  const response = await fetch("/_agent-native/auth/session");

  expect(response.status).toBe(401);
});
