import { expect, it, vi } from "vitest";

import {
  cleanupDeckWithPageRecovery,
  closePageBestEffort,
  recyclePage,
  type RecyclablePage,
} from "./page-lifecycle.ts";
import { ActionHttpError, ActionTransportError } from "./run-outcomes.ts";

function makePage(overrides: Partial<RecyclablePage> = {}): RecyclablePage {
  let closed = false;
  return {
    close: vi.fn(async () => {
      closed = true;
    }),
    goto: vi.fn(async () => undefined),
    isClosed: () => closed,
    ...overrides,
  };
}

it("recycles a live page by closing it before creating the replacement", async () => {
  const order: string[] = [];
  const first = makePage({
    close: vi.fn(async () => {
      order.push("close-first");
    }),
  });
  const second = makePage();
  const createPage = vi.fn(async () => {
    order.push("create-second");
    return second;
  });

  await expect(recyclePage(first, createPage)).resolves.toBe(second);
  expect(order).toEqual(["close-first", "create-second"]);
});

it("tolerates a crashed target when closing a recycled page", async () => {
  const crashed = makePage({
    close: vi.fn(async () => {
      throw new Error("Target crashed");
    }),
  });
  const fresh = makePage();

  await expect(recyclePage(crashed, async () => fresh)).resolves.toBe(fresh);
});

it("rethrows unexpected close errors on an open page", async () => {
  const broken = makePage({
    close: vi.fn(async () => {
      throw new Error("unexpected close failure");
    }),
  });

  await expect(closePageBestEffort(broken)).rejects.toThrow(
    "unexpected close failure",
  );
});

it("recovers scratch-deck cleanup on a fresh page after a target crash", async () => {
  const crashed = makePage();
  const recovery = makePage();
  const createPage = vi.fn(async () => recovery);
  const deleteDeck = vi
    .fn<(page: RecyclablePage) => Promise<void>>()
    .mockRejectedValueOnce(
      new ActionTransportError(
        "delete-deck action evaluation failed: Error: page.evaluate: Target crashed",
      ),
    )
    .mockResolvedValueOnce(undefined);

  await expect(
    cleanupDeckWithPageRecovery(
      crashed,
      createPage,
      "http://localhost:8099",
      deleteDeck,
    ),
  ).resolves.toBeUndefined();

  expect(createPage).toHaveBeenCalledTimes(1);
  expect(recovery.goto).toHaveBeenCalledWith("http://localhost:8099/home", {
    waitUntil: "domcontentloaded",
  });
  expect(deleteDeck).toHaveBeenNthCalledWith(1, crashed);
  expect(deleteDeck).toHaveBeenNthCalledWith(2, recovery);
  expect(recovery.close).toHaveBeenCalledTimes(1);
});

it("does not retry non-transport HTTP cleanup errors on a fresh page", async () => {
  const active = makePage();
  const createPage = vi.fn(async () => makePage());
  const deleteDeck = vi
    .fn<(page: RecyclablePage) => Promise<void>>()
    .mockRejectedValueOnce(new ActionHttpError("delete-deck", 500));

  await expect(
    cleanupDeckWithPageRecovery(
      active,
      createPage,
      "http://localhost:8099",
      deleteDeck,
    ),
  ).rejects.toBeInstanceOf(ActionHttpError);

  expect(createPage).not.toHaveBeenCalled();
});

it("closes the recovery page even when fresh-page cleanup fails", async () => {
  const crashed = makePage();
  const recovery = makePage();
  const deleteDeck = vi
    .fn<(page: RecyclablePage) => Promise<void>>()
    .mockRejectedValueOnce(
      new ActionTransportError(
        "delete-deck action evaluation failed: Error: page.evaluate: Target crashed",
      ),
    )
    .mockRejectedValueOnce(new ActionHttpError("delete-deck", 500));

  await expect(
    cleanupDeckWithPageRecovery(
      crashed,
      async () => recovery,
      "http://localhost:8099",
      deleteDeck,
    ),
  ).rejects.toThrow(/Target crashed.*fresh-page cleanup retry failed/);

  expect(recovery.close).toHaveBeenCalledTimes(1);
});
