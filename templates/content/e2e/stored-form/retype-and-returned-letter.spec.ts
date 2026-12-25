import { expect, test, type Page } from "@playwright/test";

import { AUTH_FILES } from "../auth-files";
import {
  ACTIVE_EDITOR,
  BODY_SAVES,
  createPage,
  deleteEditorText,
  getDocument,
  gotoEditor,
  Markers,
  postAction,
  TabSet,
  typeAtParagraphEnd,
} from "../helpers";
import { enterGateArm, leaveGateArm } from "../live-body-gate";

test.describe.configure({ retries: 0, timeout: 180_000 });

const stripCursor = (lines: string[]) =>
  lines
    .map((text) => text.replace(/\n?e2e\+[\w.-]+/g, "").trim())
    .filter(Boolean);

const readTabParagraphs = async (tab: Page) =>
  stripCursor(
    (await tab.locator(`${ACTIVE_EDITOR} > p`).allInnerTexts()).map((text) =>
      text.replaceAll("\u00a0", " ").trim(),
    ),
  );

const readSavedParagraphs = async (page: Page, id: string) =>
  ((await getDocument(page, id)).content ?? "")
    .split(/\n+/)
    .map((text) => text.trim())
    .filter(Boolean);

test.afterEach(async ({ page }) => {
  await leaveGateArm(page);
});

test("retyping a peer-deleted word keeps both words once across fresh viewer, next letter, and reload", async ({
  page,
  context,
  browser,
}) => {
  const tabs = await TabSet.create(context);
  const markers = new Markers();
  const id = await createPage(
    page,
    "retype-deleted-word",
    ["Alpha", "Bravo", "Charlie", "Delta"]
      .map((name) => `${name} paragraph.`)
      .join("\n\n"),
  );
  await enterGateArm(page, id);
  const a = await tabs.open("A", id);
  const b = await tabs.open("B", id);
  await tabs.showAll();

  const [b2, b4, a4] = [
    markers.next("B"),
    markers.next("B"),
    markers.next("A"),
  ];

  // Tab B types b2 in Delta and waits until it reaches Tab A and SQL.
  await typeAtParagraphEnd(b, "Delta paragraph", ` ${b2}`);
  await tabs.waitForText(a, b2);
  await expect
    .poll(async () => (await getDocument(page, id)).content ?? "", {
      timeout: 20_000,
    })
    .toContain(b2);

  // Tab A deletes b2 and types a4 in Charlie (saving body:7 while Tab B still
  // holds body:6 in its SQL watermark).
  await deleteEditorText(a, ` ${b2}`);
  await typeAtParagraphEnd(a, "Charlie paragraph", ` ${a4}`);
  await expect(b.locator(ACTIVE_EDITOR)).not.toContainText(b2, {
    timeout: 15_000,
  });
  await expect
    .poll(async () => (await getDocument(page, id)).content ?? "", {
      timeout: 20_000,
    })
    .toContain(a4);

  // Tab B sees b2 gone, retypes b2, pauses past one autosave debounce, then types b4.
  await typeAtParagraphEnd(b, "Delta paragraph", ` ${b2}`);
  // fixed-sleep-ok: deliberately lets the 500ms autosave debounce fire between b2 and b4
  await b.waitForTimeout(600);
  await typeAtParagraphEnd(b, "Delta paragraph", ` ${b4}`);

  const wantBeforeLetter = [
    "Alpha paragraph.",
    "Bravo paragraph.",
    `Charlie paragraph. ${a4}`,
    `Delta paragraph. ${b2} ${b4}`,
  ];
  await expect
    .poll(() => readSavedParagraphs(page, id), { timeout: 20_000 })
    .toEqual(wantBeforeLetter);
  expect(await readTabParagraphs(a)).toEqual(wantBeforeLetter);
  expect(await readTabParagraphs(b)).toEqual(wantBeforeLetter);

  // A fresh viewer in a clean browser context must see the right text and must
  // not pull open tabs back to any stale snapshot after the 4s settle window.
  const freshCtx = await browser.newContext({
    storageState: AUTH_FILES.state,
    baseURL: process.env.CONTENT_BASE_URL || "http://127.0.0.1:8090",
  });
  try {
    await freshCtx.route(
      (url) => url.pathname === "/_agent-native/events",
      (route) => route.fulfill({ status: 404, body: "disabled" }),
    );
    const freshTab = await freshCtx.newPage();
    await gotoEditor(freshTab, id);
    // fixed-sleep-ok: waits past the 4s PEER_SETTLE_MS / failover window where fresh viewers regressed
    await freshTab.waitForTimeout(4_500);
    expect(await readTabParagraphs(freshTab)).toEqual(wantBeforeLetter);
  } finally {
    await freshCtx.close();
  }

  // Typing one letter in Alpha in Tab A must not duplicate b4 or drop b2.
  await typeAtParagraphEnd(a, "Alpha paragraph", "z");
  const wantAfterLetter = [
    "Alpha paragraph.z",
    "Bravo paragraph.",
    `Charlie paragraph. ${a4}`,
    `Delta paragraph. ${b2} ${b4}`,
  ];
  await expect
    .poll(() => readSavedParagraphs(page, id), { timeout: 20_000 })
    .toEqual(wantAfterLetter);
  expect(await readTabParagraphs(a)).toEqual(wantAfterLetter);
  expect(await readTabParagraphs(b)).toEqual(wantAfterLetter);

  // Reloading both tabs must keep b2 and b4 exactly once everywhere.
  await a.reload({ waitUntil: "domcontentloaded" });
  await expect(a.locator(ACTIVE_EDITOR)).toHaveAttribute(
    "contenteditable",
    "true",
    { timeout: 30_000 },
  );
  await b.reload({ waitUntil: "domcontentloaded" });
  await expect(b.locator(ACTIVE_EDITOR)).toHaveAttribute(
    "contenteditable",
    "true",
    { timeout: 30_000 },
  );
  // fixed-sleep-ok: waits past post-reload reconcile settle to verify no late snapshot overwrite
  await a.waitForTimeout(4_000);
  expect(await readTabParagraphs(a)).toEqual(wantAfterLetter);
  expect(await readTabParagraphs(b)).toEqual(wantAfterLetter);
  expect(await readSavedParagraphs(page, id)).toEqual(wantAfterLetter);
});

test("deleting a word right after the other tab saved it never brings the deleted word back", async ({
  page,
  context,
}) => {
  const tabs = await TabSet.create(context);
  const markers = new Markers();
  const id = await createPage(
    page,
    "deleted-word-stays-deleted",
    ["Alpha", "Bravo", "Charlie", "Delta"]
      .map((name) => `${name} paragraph.`)
      .join("\n\n"),
  );
  await enterGateArm(page, id);
  const a = await tabs.open("A", id);
  const b = await tabs.open("B", id);
  await tabs.showAll();

  const word = markers.next("B");
  const kept = markers.next("A");

  await typeAtParagraphEnd(b, "Alpha paragraph", ` ${word}`);
  await tabs.waitForText(a, word);
  await expect
    .poll(async () => (await getDocument(page, id)).content ?? "", {
      timeout: 20_000,
    })
    .toContain(word);

  // Tab A deletes word before its SQL poll reads Tab B's save, then types kept.
  await deleteEditorText(a, ` ${word}`);
  await typeAtParagraphEnd(a, "Charlie paragraph", ` ${kept}`);

  const want = [
    "Alpha paragraph.",
    "Bravo paragraph.",
    `Charlie paragraph. ${kept}`,
    "Delta paragraph.",
  ];
  await expect
    .poll(() => readSavedParagraphs(page, id), { timeout: 20_000 })
    .toEqual(want);
  // fixed-sleep-ok: waits past the 6s poll/failover reconcile window to ensure deleted word does not return
  await a.waitForTimeout(6_000);
  expect(await readTabParagraphs(a)).toEqual(want);
  expect(await readTabParagraphs(b)).toEqual(want);
  expect(await readSavedParagraphs(page, id)).toEqual(want);
});

test("two tabs plus an agent edit hit the verified prior-delta path without doubling words", async ({
  page,
  context,
}) => {
  const tabs = await TabSet.create(context);
  const markers = new Markers();
  const id = await createPage(
    page,
    "agent-edit-stale-base-no-double",
    "Charlie fox here",
  );
  await enterGateArm(page, id);
  const a = await tabs.open("A", id);
  const b = await tabs.open("B", id);
  await tabs.showAll();

  let sentPriorDeltaCount = 0;
  context.on("request", (request) => {
    if (request.method() !== "POST") return;
    if (
      new URL(request.url()).pathname !==
      "/_agent-native/actions/update-document"
    )
      return;
    try {
      const body = request.postDataJSON() as Record<string, unknown> | null;
      if (typeof body?.priorAuthoredCandidateContent === "string") {
        sentPriorDeltaCount += 1;
      }
    } catch {
      // ignore
    }
  });

  // Agent replaces a word near the end of the paragraph while Tab A still holds
  // the original base and sends two consecutive saves.
  await postAction(page, "edit-document", {
    id,
    old_text: "fox",
    new_text: "AG0k",
  });

  const u1 = markers.next("U");
  const u2 = markers.next("U");
  await typeAtParagraphEnd(a, "Charlie", ` ${u1}`);
  // fixed-sleep-ok: waits past the 500ms autosave debounce so save 1 lands before save 2 queues
  await a.waitForTimeout(900);
  await typeAtParagraphEnd(a, "Charlie", ` ${u2}`);

  await expect
    .poll(async () => (await getDocument(page, id)).content ?? "", {
      timeout: 20_000,
    })
    .toBe(`Charlie AG0k here ${u1} ${u2}`);
  const saved = (await getDocument(page, id)).content ?? "";
  expect(saved).toContain("AG0k");
  expect(saved.split(u1).length - 1).toBe(1);
  expect(saved.split(u2).length - 1).toBe(1);
  expect(await readTabParagraphs(a)).toEqual([`Charlie AG0k here ${u1} ${u2}`]);
  expect(await readTabParagraphs(b)).toEqual([`Charlie AG0k here ${u1} ${u2}`]);
  if (BODY_SAVES === "update-document") {
    expect(sentPriorDeltaCount).toBeGreaterThanOrEqual(1);
  }
});
