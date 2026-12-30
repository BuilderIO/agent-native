import { expect, it, vi } from "vitest";

import { isRetryableInfraError } from "./retry-infra.ts";

async function loadRetryInfraOnce() {
  const retryInfra = await import("./retry-infra.ts");
  expect(retryInfra.retryInfraOnce).toBeTypeOf("function");
  return retryInfra.retryInfraOnce;
}

it("retries a timed-out sign-in probe once and returns the second result", async () => {
  const probe = vi
    .fn<() => Promise<number>>()
    .mockRejectedValueOnce(
      new Error(
        "GET /_agent-native/actions/list-decks?limit=1 timed out after 30000ms",
      ),
    )
    .mockResolvedValueOnce(200);

  const retryInfraOnce = await loadRetryInfraOnce();
  await expect(retryInfraOnce(probe)).resolves.toBe(200);
  expect(probe).toHaveBeenCalledTimes(2);
});

it("retries only once when the probe keeps timing out", async () => {
  const firstError = new Error(
    "GET /_agent-native/actions/list-decks?limit=1 timed out after 30000ms",
  );
  const secondError = new Error(
    "GET /_agent-native/actions/list-decks?limit=1 timed out after 30000ms",
  );
  const probe = vi
    .fn<() => Promise<number>>()
    .mockRejectedValueOnce(firstError)
    .mockRejectedValueOnce(secondError);

  const retryInfraOnce = await loadRetryInfraOnce();
  await expect(retryInfraOnce(probe)).rejects.toBe(secondError);
  expect(probe).toHaveBeenCalledTimes(2);
});

it("does not retry mutating or non-infra failures", async () => {
  const retryInfraOnce = await loadRetryInfraOnce();
  for (const message of [
    "POST /_agent-native/auth/local-dev timed out after 30000ms",
    "not signed in (list-decks 401) after local-dev sign-in",
  ]) {
    const error = new Error(message);
    const probe = vi.fn<() => Promise<number>>().mockRejectedValue(error);
    await expect(retryInfraOnce(probe)).rejects.toBe(error);
    expect(probe).toHaveBeenCalledTimes(1);
  }
});

it("retries timed-out read-only action and status requests", () => {
  expect(
    isRetryableInfraError(
      new Error("GET get-deck request timed out after 30000ms"),
    ),
  ).toBe(true);
  expect(
    isRetryableInfraError(
      new Error(
        "GET /_agent-native/actions/list-decks?limit=1 timed out after 30000ms",
      ),
    ),
  ).toBe(true);
});

it("does not retry timed-out mutating requests", () => {
  expect(
    isRetryableInfraError(
      new Error("create-deck request timed out after 30000ms"),
    ),
  ).toBe(false);
  expect(
    isRetryableInfraError(
      new Error("POST /_agent-native/auth/local-dev timed out after 30000ms"),
    ),
  ).toBe(false);
  expect(
    isRetryableInfraError(
      new Error("DELETE delete-deck request timed out after 30000ms"),
    ),
  ).toBe(false);
});
