import { randomUUID } from "node:crypto";

import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import * as Y from "yjs";

import { GATE_ARM } from "../gate-arm";
import {
  ACTION_HEADERS,
  ACTIVE_EDITOR,
  AgentClient,
  createPage,
  expectEditorReady,
  getDocument,
  getPreviewDraft,
  postAction,
  presentUiCapability,
  RECOVERY_UI,
  signInAccount,
  TabSet,
} from "../helpers";
import { enterGateArm } from "../live-body-gate";
import { collabBlocks } from "./collab-blocks";

// @SF-02: Opening a second tab, opening as a second person, reconnecting, or
// concurrent agent+human edits must never wipe unsaved typing or drop an agent
// edit through adopt-document-snapshot.
test.describe.configure({ timeout: 150_000, retries: 0 });

const waitForCollabText = async (page: Page, id: string, expected: string) => {
  await expect
    .poll(
      async () =>
        (await collabBlocks(page, id)).map((block) => block.text).join("\n"),
      { timeout: 15_000 },
    )
    .toContain(expected);
};

const readLines = async (page: Page): Promise<string[]> =>
  page.evaluate((selector: string) => {
    const ed = (
      document.querySelector(selector) as {
        editor?: {
          state: {
            doc: {
              descendants: (
                fn: (node: {
                  isTextblock: boolean;
                  textContent: string;
                }) => void,
              ) => void;
            };
          };
        };
      } | null
    )?.editor;
    if (!ed) return [];
    const lines: string[] = [];
    ed.state.doc.descendants((node) => {
      if (node.isTextblock) lines.push(node.textContent);
    });
    if (lines.at(-1) === "") lines.pop();
    return lines;
  }, ACTIVE_EDITOR);

const selectText = async (
  page: Page,
  find: string,
  where: "before" | "after" | "select",
) =>
  page.evaluate(
    ({
      selector,
      find: needle,
      where: placement,
    }: {
      selector: string;
      find: string;
      where: "before" | "after" | "select";
    }) => {
      const ed = (
        document.querySelector(selector) as {
          editor?: {
            state: {
              doc: {
                descendants: (
                  fn: (
                    node: { isText: boolean; text?: string },
                    pos: number,
                  ) => void,
                ) => void;
              };
            };
            commands: {
              setTextSelection: (
                sel: number | { from: number; to: number },
              ) => void;
            };
            view: { focus: () => void };
          };
        } | null
      )?.editor;
      if (!ed) throw new Error("Missing editor");
      let from = -1;
      ed.state.doc.descendants((node, pos) => {
        if (node.isText && node.text?.includes(needle)) {
          from = pos + node.text.indexOf(needle);
        }
      });
      if (from === -1) throw new Error(`Missing selection ${needle}`);
      const to = from + needle.length;
      ed.commands.setTextSelection(
        placement === "select"
          ? { from, to }
          : placement === "before"
            ? from
            : to,
      );
      ed.view.focus();
    },
    { selector: ACTIVE_EDITOR, find, where },
  );

async function visibleNotices(page: Page): Promise<string[]> {
  const body = await page
    .locator("body")
    .innerText()
    .catch(() => "");
  return RECOVERY_UI.filter((needle) => body.includes(needle));
}

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let idx = 0;
  while ((idx = haystack.indexOf(needle, idx)) !== -1) {
    count += 1;
    idx += needle.length;
  }
  return count;
}

async function signInPeer(browser: Browser, baseURL: string, email: string) {
  const peerCtx = await browser.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  const peerPage = await peerCtx.newPage();
  const res = await signInAccount(peerPage.request, baseURL, {
    email,
    password: ["example", "adopt-preserve", "peer", "pw"].join("-"),
    name: "Adopt Peer",
  });
  expect(res.sessionEmail).toBe(email);
  expect(res.firstRunStatus).toBe(200);
  return { peerCtx, peerPage };
}

/** Assert an invariant continuously across the peer-settle window without sleeping. */
async function assertHeldAcrossWindow(
  durationMs: number,
  check: () => Promise<void>,
) {
  const deadline = Date.now() + durationMs;
  // wall-clock-ok: browser peer reconcile settle window is a real-time quiet period
  while (Date.now() < deadline) {
    await check();
    // fixed-sleep-ok: polls invariant repeatedly across the peer settle window
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  await check();
}

test.describe("adopt-document-snapshot preserves unsaved typing", () => {
  test.describe("stored-form snapshot adoption guards", () => {
    // oracle-change: adopt-document-snapshot returns 409 by design on live-copy pages
    test.skip(
      GATE_ARM === "on",
      "Snapshot adoption only applies when pages do not write through their live copy.",
    );

    for (const revMode of ["body0", "body1"] as const) {
      test(`second tab opening while Tab A has unsaved typing (${revMode}, insert + word replace)`, async ({
        page,
        context,
      }) => {
        const tag = `tab_${revMode}_${randomUUID().slice(0, 6)}`;
        const id = await createPage(
          page,
          `adopt-second-tab-${tag}`,
          "P1 init alpha\nP2 replaceMe beta\nP3 tail gamma",
        );
        await enterGateArm(page, id);
        const tabs = await TabSet.create(context, { refuseRealtime: false });
        const a = await tabs.open("A", id);
        await tabs.showAll();
        await expect
          .poll(async () => (await readLines(a)).join("\n"))
          .toContain("P3 tail gamma");

        if (revMode === "body1") {
          await selectText(a, "P1 init", "after");
          await a.keyboard.type(` SAVED1_${tag}`, { delay: 10 });
          await expect
            .poll(async () => (await getDocument(page, id)).content ?? "")
            .toContain(`SAVED1_${tag}`);
        }

        let releaseSave = false;
        const heldSaves: Array<() => void> = [];
        const holdA = async (route: {
          request: () => { method: () => string };
          continue: () => Promise<void>;
        }) => {
          if (route.request().method() !== "POST" || releaseSave) {
            await route.continue().catch(() => {});
            return;
          }
          await new Promise<void>((resolve) => heldSaves.push(resolve));
          await route.continue().catch(() => {});
        };
        await a.route("**/actions/update-document*", holdA);

        let adoptCalls = 0;
        context.on("response", (res) => {
          if (
            res.request().method() === "POST" &&
            res.url().includes("/actions/adopt-document-snapshot")
          ) {
            adoptCalls += 1;
          }
        });

        const inserted = `INS_${tag}`;
        const replaced = `REPL_${tag}`;
        await selectText(a, "P3 tail gamma", "after");
        await a.keyboard.type(` ${inserted}`, { delay: 12 });
        await waitForCollabText(page, id, inserted);

        await selectText(a, "replaceMe", "select");
        await a.keyboard.type(replaced, { delay: 12 });
        await waitForCollabText(page, id, replaced);

        expect((await getDocument(page, id)).content ?? "").not.toContain(
          inserted,
        );

        // Opening Tab B in front backgrounds Tab A, making Tab B reconcile lead.
        const b = await tabs.open("B", id);
        await tabs.showOnly(b);
        await expectEditorReady(b);
        // wall-clock-ok: browser peer reconcile settle window is a real-time quiet period
        await assertHeldAcrossWindow(2_800, async () => {
          const bText = (await readLines(b)).join("\n");
          expect(bText).toContain(inserted);
          expect(bText).toContain(replaced);
          expect(bText).not.toContain("replaceMe");
        });
        expect(
          adoptCalls,
          "second-tab opening must trigger at least one adopt-document-snapshot call",
        ).toBeGreaterThanOrEqual(1);

        await tabs.showAll();
        releaseSave = true;
        while (heldSaves.length) heldSaves.shift()?.();
        await a.unroute("**/actions/update-document*", holdA);

        const followUp = `FOLLOW_${tag}`;
        await selectText(a, "P1 init", "after");
        await a.keyboard.type(` ${followUp}`, { delay: 12 });

        await expect
          .poll(async () => (await getDocument(page, id)).content ?? "")
          .toContain(followUp);
        const adoptBeforeQuiet = adoptCalls;
        // wall-clock-ok: browser peer reconcile settle window is a real-time quiet period
        await assertHeldAcrossWindow(1_600, async () => {
          expect(adoptCalls - adoptBeforeQuiet).toBe(0);
        });

        const finalBody = (await getDocument(page, id)).content ?? "";
        expect(finalBody).toContain(inserted);
        expect(finalBody).toContain(replaced);
        expect(finalBody).not.toContain("replaceMe");
        expect(countOccurrences(finalBody, inserted)).toBe(1);
        expect(countOccurrences(finalBody, replaced)).toBe(1);
        expect(await visibleNotices(a)).toEqual([]);
        expect(await visibleNotices(b)).toEqual([]);
      });
    }

    test("second person opening shared page while owner has unsaved typing", async ({
      page,
      context,
      browser,
      baseURL,
    }) => {
      const tag = `peer_${randomUUID().slice(0, 6)}`;
      const id = await createPage(
        page,
        `adopt-second-person-${tag}`,
        "P1 shared alpha\nP2 shared beta",
      );
      await enterGateArm(page, id);
      const tabs = await TabSet.create(context, { refuseRealtime: false });
      const a = await tabs.open("A", id);
      await tabs.showAll();
      await expect
        .poll(async () => (await readLines(a)).join("\n"))
        .toContain("P2 shared beta");

      let releaseSave = false;
      const heldSaves: Array<() => void> = [];
      const holdA = async (route: {
        request: () => { method: () => string };
        continue: () => Promise<void>;
      }) => {
        if (route.request().method() !== "POST" || releaseSave) {
          await route.continue().catch(() => {});
          return;
        }
        await new Promise<void>((resolve) => heldSaves.push(resolve));
        await route.continue().catch(() => {});
      };
      await a.route("**/actions/update-document*", holdA);

      const unsaved = `PEER_UNSAVED_${tag}`;
      await selectText(a, "P2 shared beta", "after");
      await a.keyboard.type(` ${unsaved}`, { delay: 12 });
      await waitForCollabText(page, id, unsaved);

      const peerEmail = `adopt-peer-${tag}@content.test`;
      let peerCtx: BrowserContext | null = null;
      try {
        if (!baseURL) throw new Error("Missing baseURL");
        const peer = await signInPeer(browser, baseURL, peerEmail);
        peerCtx = peer.peerCtx;
        await presentUiCapability(page);
        await postAction(page, "share-resource", {
          resourceType: "document",
          resourceId: id,
          principalType: "user",
          principalId: peerEmail,
          role: "editor",
          notify: false,
        });
        await peer.peerPage.goto(`/page/${id}`, {
          waitUntil: "domcontentloaded",
        });
        await expectEditorReady(peer.peerPage);
        // wall-clock-ok: browser peer reconcile settle window is a real-time quiet period
        await assertHeldAcrossWindow(3_000, async () => {
          expect((await readLines(peer.peerPage)).join("\n")).toContain(
            unsaved,
          );
          expect((await readLines(a)).join("\n")).toContain(unsaved);
        });

        releaseSave = true;
        while (heldSaves.length) heldSaves.shift()?.();
        await a.unroute("**/actions/update-document*", holdA);

        await expect
          .poll(async () => (await getDocument(page, id)).content ?? "")
          .toContain(unsaved);
        expect(await visibleNotices(a)).toEqual([]);
        expect(await visibleNotices(peer.peerPage)).toEqual([]);
      } finally {
        if (peerCtx) await peerCtx.close().catch(() => {});
      }
    });

    test("reconnecting tab becoming reconcile lead preserves peer unsaved typing", async ({
      page,
      context,
    }) => {
      const tag = `reconn_${randomUUID().slice(0, 6)}`;
      const id = await createPage(
        page,
        `adopt-reconnect-${tag}`,
        "P1 alpha\nP2 beta",
      );
      await enterGateArm(page, id);
      const tabs = await TabSet.create(context, { refuseRealtime: false });
      const a = await tabs.open("A", id);
      const b = await tabs.open("B", id);
      await tabs.showAll();
      await expect
        .poll(async () => (await readLines(b)).join("\n"))
        .toContain("P2 beta");

      // Background B, hold A's saves, type unsaved words in A.
      await tabs.showOnly(a);
      let releaseSave = false;
      const heldSaves: Array<() => void> = [];
      const holdA = async (route: {
        request: () => { method: () => string };
        continue: () => Promise<void>;
      }) => {
        if (route.request().method() !== "POST" || releaseSave) {
          await route.continue().catch(() => {});
          return;
        }
        await new Promise<void>((resolve) => heldSaves.push(resolve));
        await route.continue().catch(() => {});
      };
      await a.route("**/actions/update-document*", holdA);

      const unsaved = `RECONN_${tag}`;
      await selectText(a, "P2 beta", "after");
      await a.keyboard.type(` ${unsaved}`, { delay: 12 });
      await waitForCollabText(page, id, unsaved);

      // Reload B in front to simulate reconnect as reconcile lead.
      await tabs.showOnly(b);
      await b.reload({ waitUntil: "domcontentloaded" });
      await expectEditorReady(b);
      await expect
        .poll(async () => (await readLines(b)).join("\n"), { timeout: 15_000 })
        .toContain(unsaved);
      // wall-clock-ok: browser peer reconcile settle window is a real-time quiet period
      await assertHeldAcrossWindow(2_800, async () => {
        expect((await readLines(b)).join("\n")).toContain(unsaved);
      });

      await tabs.showAll();
      releaseSave = true;
      while (heldSaves.length) heldSaves.shift()?.();
      await a.unroute("**/actions/update-document*", holdA);

      await expect
        .poll(async () => (await getDocument(page, id)).content ?? "")
        .toContain(unsaved);
      expect(await visibleNotices(a)).toEqual([]);
      expect(await visibleNotices(b)).toEqual([]);
    });

    test("reconnecting tab with forced order (A word update held until B reloads and settles) preserves peer unsaved typing", async ({
      page,
      context,
    }) => {
      const tag = `reconn_forced_${randomUUID().slice(0, 6)}`;
      const id = await createPage(
        page,
        `adopt-reconnect-forced-${tag}`,
        "P1 alpha\nP2 beta",
      );
      await enterGateArm(page, id);
      const tabs = await TabSet.create(context, { refuseRealtime: false });
      const a = await tabs.open("A", id);
      const b = await tabs.open("B", id);
      await tabs.showAll();
      await expect
        .poll(async () => (await readLines(b)).join("\n"))
        .toContain("P2 beta");

      await tabs.showOnly(a);
      // Prime a local Y.Doc with server state so we can decode each POST /update
      // and hold the exact update carrying Tab A's typed word until B finishes reloading.
      const stateRes = await page.request.get(
        `/_agent-native/collab/${id}/state`,
      );
      const stateJson = (await stateRes.json()) as { state: string };
      const probeDoc = new Y.Doc();
      Y.applyUpdate(probeDoc, Buffer.from(stateJson.state, "base64"));

      let releaseSave = false;
      const heldSaves: Array<() => void> = [];
      const holdA = async (route: {
        request: () => { method: () => string };
        continue: () => Promise<void>;
      }) => {
        if (route.request().method() !== "POST" || releaseSave) {
          await route.continue().catch(() => {});
          return;
        }
        await new Promise<void>((resolve) => heldSaves.push(resolve));
        await route.continue().catch(() => {});
      };
      await a.route("**/actions/update-document*", holdA);

      let releaseWordUpdate = false;
      let heldWordCount = 0;
      const heldUpdates: Array<() => void> = [];
      const unsaved = `RECONN_FORCED_${tag}`;
      const holdWordCollab = async (route: {
        request: () => {
          method: () => string;
          url: () => string;
          postDataJSON: () => unknown;
        };
        continue: () => Promise<void>;
      }) => {
        const req = route.request();
        if (
          !releaseWordUpdate &&
          req.method() === "POST" &&
          req.url().endsWith("/update")
        ) {
          try {
            const payload = req.postDataJSON() as { update?: string } | null;
            if (typeof payload?.update === "string") {
              Y.applyUpdate(probeDoc, Buffer.from(payload.update, "base64"));
              const xmlText = probeDoc.getXmlFragment("default").toString();
              if (xmlText.includes("RECONN_FORCED_")) {
                heldWordCount += 1;
                await new Promise<void>((resolve) => heldUpdates.push(resolve));
              }
            }
          } catch {
            // Fall through if request body is not JSON.
          }
        }
        await route.continue().catch(() => {});
      };
      await a.route(`**/_agent-native/collab/${id}/update**`, holdWordCollab);

      await selectText(a, "P2 beta", "after");
      await a.keyboard.type(` ${unsaved}`, { delay: 12 });
      await expect
        .poll(() => heldWordCount, { timeout: 15_000 })
        .toBeGreaterThan(0);

      // Reload B while A's word-carrying /update is still held so B settles first.
      await tabs.showOnly(b);
      await b.reload({ waitUntil: "domcontentloaded" });
      await expectEditorReady(b);
      await expect
        .poll(async () => (await readLines(b)).join("\n"))
        .toContain("P2 beta");

      // Release A's held collab /update and saves -> A's word arrives cleanly in B and SQL.
      releaseWordUpdate = true;
      while (heldUpdates.length) heldUpdates.shift()?.();
      await a.unroute(`**/_agent-native/collab/${id}/update**`, holdWordCollab);
      probeDoc.destroy();

      await tabs.showAll();
      await expect
        .poll(async () => (await readLines(b)).join("\n"), { timeout: 15_000 })
        .toContain(unsaved);

      releaseSave = true;
      while (heldSaves.length) heldSaves.shift()?.();
      await a.unroute("**/actions/update-document*", holdA);

      await expect
        .poll(async () => (await getDocument(page, id)).content ?? "", {
          timeout: 20_000,
        })
        .toContain(unsaved);
      expect(await visibleNotices(a)).toEqual([]);
      expect(await visibleNotices(b)).toEqual([]);
    });

    test("T1: agent edit while A types merges into R3, reaches live copy, and survives B edit + A reload", async ({
      page,
      context,
    }) => {
      const tag = `t1_${randomUUID().slice(0, 6)}`;
      const id = await createPage(
        page,
        `adopt-t1-${tag}`,
        "Para1 human\nPara2 agent\nPara3 peer",
      );
      await enterGateArm(page, id);
      const tabs = await TabSet.create(context, { refuseRealtime: false });
      const a = await tabs.open("A", id);
      await tabs.showAll();
      await expect
        .poll(async () => (await readLines(a)).join("\n"))
        .toContain("Para3 peer");

      // Hold A's save briefly so agent edit R2 lands before A's debounced save merges R3.
      let releaseSave = false;
      const heldSaves: Array<() => void> = [];
      const holdA = async (route: {
        request: () => { method: () => string };
        continue: () => Promise<void>;
      }) => {
        if (route.request().method() !== "POST" || releaseSave) {
          await route.continue().catch(() => {});
          return;
        }
        await new Promise<void>((resolve) => heldSaves.push(resolve));
        await route.continue().catch(() => {});
      };
      await a.route("**/actions/update-document*", holdA);

      let adoptAnswers = 0;
      context.on("response", (res) => {
        if (
          res.request().method() === "POST" &&
          res.url().includes("/actions/adopt-document-snapshot") &&
          res.status() === 200
        ) {
          adoptAnswers += 1;
        }
      });

      const aWord = `AWORD_${tag}`;
      const gWord = `GWORD_${tag}`;
      const bWord = `BWORD_${tag}`;
      const doc0 = await getDocument(page, id);

      const collabPush = a.waitForResponse(
        (res) =>
          res.url().includes("/_agent-native/collab/") &&
          res.url().endsWith("/update") &&
          res.status() === 200,
      );
      await selectText(a, "Para1 human", "after");
      await a.keyboard.type(` ${aWord}`, { delay: 12 });
      await collabPush;

      // Agent writes R2 = base + G while A's save is held.
      const agent = AgentClient.shared(page);
      const receipt = await agent.callJson("edit-document", {
        id,
        baseRevision: doc0.revision,
        idempotencyKey: `${id}-t1-agent`,
        edits: [{ find: "Para2 agent", replace: `Para2 agent ${gWord}` }],
      });
      expect(receipt.applied).toBe(1);

      // Release A's save -> merges R3 = base + G + A (human_session).
      releaseSave = true;
      while (heldSaves.length) heldSaves.shift()?.();
      await a.unroute("**/actions/update-document*", holdA);

      // Both live editor and SQL must converge to hold BOTH G and A!
      await expect
        .poll(async () => (await readLines(a)).join("\n"), { timeout: 20_000 })
        .toContain(gWord);
      expect((await readLines(a)).join("\n")).toContain(aWord);
      expect(adoptAnswers).toBeGreaterThanOrEqual(1);

      const sqlAfterR3 = (await getDocument(page, id)).content ?? "";
      expect(sqlAfterR3).toContain(gWord);
      expect(sqlAfterR3).toContain(aWord);

      // B opens, types one word, and saves -> G, A, B all stay in SQL and editor!
      const b = await tabs.open("B", id);
      await tabs.showOnly(b);
      await expectEditorReady(b);
      await expect
        .poll(async () => (await readLines(b)).join("\n"))
        .toContain(gWord);
      await selectText(b, "Para3 peer", "after");
      await b.keyboard.type(` ${bWord}`, { delay: 12 });
      await expect
        .poll(async () => (await getDocument(page, id)).content ?? "", {
          timeout: 15_000,
        })
        .toContain(bWord);

      const sqlAfterB = (await getDocument(page, id)).content ?? "";
      expect(sqlAfterB).toContain(gWord);
      expect(sqlAfterB).toContain(aWord);
      expect(sqlAfterB).toContain(bWord);
      expect(countOccurrences(sqlAfterB, gWord)).toBe(1);
      expect(countOccurrences(sqlAfterB, aWord)).toBe(1);
      expect(countOccurrences(sqlAfterB, bWord)).toBe(1);

      // A reloads -> G, A, B all still in A's editor and SQL!
      await tabs.showAll();
      await a.reload({ waitUntil: "domcontentloaded" });
      await expectEditorReady(a);
      await expect
        .poll(async () => (await readLines(a)).join("\n"))
        .toContain(bWord);
      const aReloadText = (await readLines(a)).join("\n");
      expect(aReloadText).toContain(gWord);
      expect(aReloadText).toContain(aWord);
      expect(await visibleNotices(a)).toEqual([]);
      expect(await visibleNotices(b)).toEqual([]);
    });

    for (const agentMode of ["change", "replace", "delete"] as const) {
      test(`T7: marked page, agent ${agentMode}s para 1 while A types in para 2 + Enter, then B opens`, async ({
        page,
        context,
      }) => {
        const tag = `t7_${agentMode}_${randomUUID().slice(0, 6)}`;
        const id = await createPage(
          page,
          `adopt-t7-${tag}`,
          "Tuesday meeting\nDraft notes\nFooter stable",
        );
        await enterGateArm(page, id);
        const tabs = await TabSet.create(context, { refuseRealtime: false });
        const a = await tabs.open("A", id);
        await tabs.showAll();
        await expect
          .poll(async () => (await readLines(a)).join("\n"))
          .toContain("Footer stable");

        let releaseSave = false;
        const heldSaves: Array<() => void> = [];
        const holdA = async (route: {
          request: () => { method: () => string };
          continue: () => Promise<void>;
        }) => {
          if (route.request().method() !== "POST" || releaseSave) {
            await route.continue().catch(() => {});
            return;
          }
          await new Promise<void>((resolve) => heldSaves.push(resolve));
          await route.continue().catch(() => {});
        };
        await a.route("**/actions/update-document*", holdA);

        const aTyped = `FINISHED_${tag}`;
        const gWord = `AG_${agentMode}_${tag}`;
        const doc0 = await getDocument(page, id);

        // Agent edits paragraph 1 (change, replace, or delete).
        const agent = AgentClient.shared(page);
        const edit =
          agentMode === "change"
            ? { find: "Tuesday meeting", replace: `Tuesday meeting ${gWord}` }
            : agentMode === "replace"
              ? { find: "Tuesday meeting", replace: `Wednesday ${gWord}` }
              : { find: "Tuesday meeting\n", replace: "" };
        const receipt = await agent.callJson("edit-document", {
          id,
          baseRevision: doc0.revision,
          idempotencyKey: `${id}-t7-agent`,
          edits: [edit],
        });
        expect(receipt.applied).toBe(1);

        // A types in paragraph 2 and presses Enter (trailing blank paragraph).
        const collabPush = a.waitForResponse(
          (res) =>
            res.url().includes("/_agent-native/collab/") &&
            res.url().endsWith("/update") &&
            res.status() === 200,
        );
        await selectText(a, "Draft notes", "after");
        await a.keyboard.type(` ${aTyped}`, { delay: 12 });
        await a.keyboard.press("Enter");
        await collabPush;

        // Tab B opens in front while A's save is still held -> must NOT wipe A's typing!
        const b = await tabs.open("B", id);
        await tabs.showOnly(b);
        await expectEditorReady(b);
        // wall-clock-ok: browser peer reconcile settle window is a real-time quiet period
        await assertHeldAcrossWindow(2_800, async () => {
          expect((await readLines(b)).join("\n")).toContain(aTyped);
        });

        // Release A's save -> both A's typing and agent's edit converge once everywhere!
        await tabs.showAll();
        releaseSave = true;
        while (heldSaves.length) heldSaves.shift()?.();
        await a.unroute("**/actions/update-document*", holdA);

        await expect
          .poll(async () => (await getDocument(page, id)).content ?? "", {
            timeout: 20_000,
          })
          .toContain(aTyped);
        if (agentMode !== "delete") {
          await expect
            .poll(async () => (await readLines(a)).join("\n"), {
              timeout: 20_000,
            })
            .toContain(gWord);
          await expect
            .poll(async () => (await readLines(b)).join("\n"), {
              timeout: 20_000,
            })
            .toContain(gWord);
        } else {
          await expect
            .poll(async () => (await readLines(a)).join("\n"), {
              timeout: 20_000,
            })
            .not.toContain("Tuesday meeting");
          await expect
            .poll(async () => (await readLines(b)).join("\n"), {
              timeout: 20_000,
            })
            .not.toContain("Tuesday meeting");
        }

        const sqlFinal = (await getDocument(page, id)).content ?? "";
        expect(countOccurrences(sqlFinal, aTyped)).toBe(1);
        if (agentMode === "delete") {
          expect(sqlFinal).not.toContain("Tuesday meeting");
        } else {
          expect(countOccurrences(sqlFinal, gWord)).toBe(1);
        }
        if (agentMode === "replace") {
          expect(sqlFinal).not.toContain("Tuesday meeting");
        }

        // Fresh load verifies persisted state matches both editors.
        const fresh = await tabs.open("C", id);
        await expectEditorReady(fresh);
        await expect
          .poll(async () => (await readLines(fresh)).join("\n"))
          .toContain(aTyped);
        const freshText = (await readLines(fresh)).join("\n");
        expect(countOccurrences(freshText, aTyped)).toBe(1);
        if (agentMode === "delete") {
          expect(freshText).not.toContain("Tuesday meeting");
        } else {
          expect(countOccurrences(freshText, gWord)).toBe(1);
        }
        expect(await visibleNotices(a)).toEqual([]);
        expect(await visibleNotices(b)).toEqual([]);
      });
    }
  });

  test("agent insert, change, and delete still land when no tab is open", async ({
    page,
    context,
  }) => {
    const tag = `agent_${randomUUID().slice(0, 6)}`;
    const id = await createPage(
      page,
      `adopt-agent-closed-${tag}`,
      "KeepA one\nDeleteMe two\nChangeMe three",
    );
    await enterGateArm(page, id);
    const tabs = await TabSet.create(context, { refuseRealtime: false });
    const a = await tabs.open("A", id);
    await tabs.showAll();
    await expect
      .poll(async () => (await readLines(a)).join("\n"))
      .toContain("ChangeMe three");
    await a.close();

    const doc0 = await getDocument(page, id);
    const agent = AgentClient.shared(page);
    const receipt = await agent.callJson("edit-document", {
      id,
      baseRevision: doc0.revision,
      idempotencyKey: `${id}-agent-closed`,
      edits: [
        { find: "DeleteMe two\n", replace: "" },
        {
          find: "ChangeMe three",
          replace: `Changed_${tag}\nInserted_${tag}`,
        },
      ],
    });
    expect(receipt.applied).toBe(2);

    const b = await tabs.open("B", id);
    await tabs.showAll();
    await expect
      .poll(async () => (await readLines(b)).join("\n"))
      .toContain(`Inserted_${tag}`);
    const bText = (await readLines(b)).join("\n");
    expect(bText).toContain(`Changed_${tag}`);
    expect(bText).not.toContain("DeleteMe two");
    expect(await getPreviewDraft(page, id)).toBeNull();
  });
});
