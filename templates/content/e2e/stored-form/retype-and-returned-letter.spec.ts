import { expect, test, type Page } from "@playwright/test";

import { AUTH_FILES } from "../auth-files";
import {
  ACTIVE_EDITOR,
  AgentClient,
  createPage,
  deleteEditorText,
  getDocument,
  gotoEditor,
  Markers,
  TabSet,
  typeAtParagraphEnd,
} from "../helpers";
import { enterGateArm, knownLossOnArm, leaveGateArm } from "../live-body-gate";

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

test(
  "retyping a peer-deleted word keeps both words once across fresh viewer, next letter, and reload",
  knownLossOnArm({
    off: {
      lane: "L4",
      outcome: "SF-01",
      reason:
        "On the legacy SQL save path, retyping a word a peer just deleted sends a candidate that matches the tab's pre-deletion authoredBase, so the server drops the retyped word and later saves double the next word.",
    },
  }),
  async ({ page, context, browser }, testInfo) => {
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

    // Tab A deletes b2 and types a4 in Charlie while Tab B's SQL watermark lags.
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
    // fixed-sleep-ok: pausing past the 500 ms autosave debounce is the scenario under test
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
    await expect
      .poll(() => readTabParagraphs(a), { timeout: 20_000 })
      .toEqual(wantBeforeLetter);
    await expect
      .poll(() => readTabParagraphs(b), { timeout: 20_000 })
      .toEqual(wantBeforeLetter);

    // A fresh viewer in a clean browser context must see the right text and
    // must not pull open tabs back to any stale snapshot after settle.
    const freshBaseURL =
      testInfo.project.use.baseURL ?? new URL(page.url()).origin;
    const freshCtx = await browser.newContext({
      storageState: AUTH_FILES.state,
      baseURL: freshBaseURL,
    });
    try {
      await freshCtx.route(
        (url) => url.pathname === "/_agent-native/events",
        (route) => route.fulfill({ status: 404, body: "disabled" }),
      );
      const freshTab = await freshCtx.newPage();
      await gotoEditor(freshTab, id);
      // fixed-sleep-ok: waits past the 4 s PEER_SETTLE_MS failover window to verify no late overwrite
      await freshTab.waitForTimeout(4_500); // e2e-harness-ignore: waits past 4s PEER_SETTLE_MS failover window where fresh viewers regressed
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
    await expect
      .poll(() => readTabParagraphs(a), { timeout: 20_000 })
      .toEqual(wantAfterLetter);
    await expect
      .poll(() => readTabParagraphs(b), { timeout: 20_000 })
      .toEqual(wantAfterLetter);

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
    // fixed-sleep-ok: waits past the 4 s post-reload reconcile settle window to verify no late overwrite
    await a.waitForTimeout(4_000); // e2e-harness-ignore: waits past post-reload reconcile settle to verify no late overwrite
    expect(await readTabParagraphs(a)).toEqual(wantAfterLetter);
    expect(await readTabParagraphs(b)).toEqual(wantAfterLetter);
    expect(await readSavedParagraphs(page, id)).toEqual(wantAfterLetter);
  },
);

test(
  "deleting a word right after the other tab saved it never brings the deleted word back",
  knownLossOnArm({
    off: {
      lane: "L4",
      outcome: "SF-01",
      reason:
        "On the legacy SQL save path, deleting a word before polling the other tab's save can adopt the pre-deletion SQL snapshot and resurrect the deleted word.",
    },
  }),
  async ({ page, context }) => {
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
    // fixed-sleep-ok: waits past the 6 s reconcile failover window to prove the deleted word stays gone
    await a.waitForTimeout(6_000); // e2e-harness-ignore: waits past 6s poll/failover reconcile window to ensure deleted word stays gone
    await expect
      .poll(() => readTabParagraphs(a), { timeout: 20_000 })
      .toEqual(want);
    await expect
      .poll(() => readTabParagraphs(b), { timeout: 20_000 })
      .toEqual(want);
    expect(await readSavedParagraphs(page, id)).toEqual(want);
  },
);

test(
  "agent two-place edit in one paragraph keeps untouched text and concurrent edits between both places",
  // The edit-range follow-up must fix the doubled word before enabling live writes.
  knownLossOnArm({
    on: {
      lane: "unowned",
      outcome: "SF-02",
      reason:
        "An agent edit in two places of one paragraph doubles a word the person deletes and retypes between them.",
    },
  }),
  async ({ page, context }) => {
    const tabs = await TabSet.create(context);
    const markers = new Markers();
    const id = await createPage(
      page,
      "agent-two-place-paragraph",
      "aone ctwo btwo done dtwo",
    );
    await enterGateArm(page, id);
    const a = await tabs.open("A", id);
    await tabs.showAll();

    const agX = markers.next("AGX");
    const agY = markers.next("AGY");
    const agent = AgentClient.shared(page);

    // Hold A's outbound collab update while A deletes and retypes "btwo" between
    // "ctwo" and "done", and the agent applies a two-place edit on "ctwo" and "done".
    let releaseCollab = () => {};
    const held: Array<() => void> = [];
    await a.route(
      (url) => /^\/_agent-native\/collab\/[^/]+\/update$/.test(url.pathname),
      async (route) => {
        await new Promise<void>((resolve) => {
          held.push(resolve);
        });
        await route.continue();
      },
    );
    releaseCollab = () => {
      for (const resolve of held.splice(0)) resolve();
    };

    try {
      await deleteEditorText(a, "btwo");
      await a.keyboard.type("btwo", { delay: 15 });

      const { revision } = await getDocument(page, id);
      const receipt = await agent.callJson<{
        applied?: number;
        total?: number;
      }>("edit-document", {
        id,
        baseRevision: revision,
        idempotencyKey: `${id}-two-place-${Date.now()}`,
        edits: [
          { find: "ctwo", replace: agX },
          { find: "done", replace: agY },
        ],
      });
      expect({ applied: receipt.applied, total: receipt.total }).toEqual({
        applied: 2,
        total: 2,
      });
    } finally {
      releaseCollab();
      await a.unroute((url) =>
        /^\/_agent-native\/collab\/[^/]+\/update$/.test(url.pathname),
      );
    }

    const want = [`aone ${agX} btwo ${agY} dtwo`];
    await expect
      .poll(() => readSavedParagraphs(page, id), { timeout: 25_000 })
      .toEqual(want);
    await expect
      .poll(() => readTabParagraphs(a), { timeout: 25_000 })
      .toEqual(want);
  },
);
