import { expect, test } from "vitest";

import {
  createCustomView,
  createCustomViewStore,
  customViewInputSchema,
  customViewSchema,
} from "./custom-views";

const day = 24 * 60 * 60 * 1_000;
const now = Date.parse("2026-12-07T10:00:00Z");
const input = {
  title: "Follow up",
  sections: [{ label: "This week", itemIds: ["one", "one", "two"] }],
};

function setup() {
  const entries = new Map<string, Record<string, unknown>>();
  return createCustomViewStore(
    "mail",
    {
      async read(key) {
        return entries.get(key) ?? null;
      },
      async compareAndSet(key, expected, next) {
        if ((entries.get(key) ?? null) !== expected) return false;
        entries.set(key, next);
        return true;
      },
    },
    customViewSchema,
  );
}

test("keeps 24-hour views and distinguishes expired from missing", async () => {
  const store = setup();
  const view = createCustomView("mail", input, "bundle", now);
  expect(view.sections[0]?.itemIds).toEqual(["one", "two"]);
  expect(Date.parse(view.expiresAt) - Date.parse(view.createdAt)).toBe(day);
  await store.create(view, now);
  expect(await store.read(view.id, now + day - 1)).toEqual({
    status: "ok",
    view,
  });
  expect(await store.read(view.id, now + day)).toEqual({
    status: "expired",
    view,
  });
  expect(await store.prune(now + day)).toBe(1);
  expect(await store.read(view.id, now + day)).toEqual({ status: "not_found" });
});

test("dismiss is idempotent and undo works only before expiry", async () => {
  const store = setup();
  const view = await store.create(
    createCustomView("mail", input, "bundle", now),
    now,
  );
  const dismissed = await store.dismiss(view.id, now + 1);
  expect(dismissed).toMatchObject({
    status: "dismissed",
    view: { dismissedAt: new Date(now + 1).toISOString() },
  });
  expect(await store.dismiss(view.id, now + 2)).toEqual(dismissed);
  expect(await store.undo(view.id, now + 3)).toEqual({ status: "ok", view });
  await store.dismiss(view.id, now + 4);
  expect(await store.undo(view.id, now + day)).toMatchObject({
    status: "expired",
  });
});

test("bounds concurrent writes to the last twenty-five views", async () => {
  const store = setup();
  const views = Array.from({ length: 26 }, () =>
    createCustomView("mail", input, "highlight", now),
  );
  await Promise.all(views.slice(0, 5).map((view) => store.create(view, now)));
  for (const view of views.slice(5, 25)) await store.create(view, now);
  const last = views[25];
  // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
  if (!last) throw new Error("Expected twenty-six views");
  await store.create(last, now);
  const reads = await Promise.all(
    views.map((view) => store.read(view.id, now)),
  );
  expect(reads[0]?.status).toBe("not_found");
  expect(reads.slice(1).every((read) => read.status === "ok")).toBe(true);
});

test("validates the number of sections and the union of their item IDs", () => {
  const itemIds = Array.from({ length: 100 }, (_, index) => String(index));
  const section = { label: "This week", itemIds };
  expect(
    customViewInputSchema.safeParse({
      title: input.title,
      sections: [section, section],
    }).success,
  ).toBe(true);
  expect(
    customViewInputSchema.safeParse({
      title: input.title,
      sections: [section, { ...section, itemIds: ["new"] }],
    }).success,
  ).toBe(false);
  expect(
    customViewInputSchema.safeParse({
      title: input.title,
      sections: Array.from({ length: 9 }, () => section),
    }).success,
  ).toBe(false);
});
