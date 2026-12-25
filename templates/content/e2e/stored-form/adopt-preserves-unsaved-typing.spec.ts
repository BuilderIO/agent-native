import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";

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

// @SF-02: Opening a second tab, opening as a second person, reconnecting, or
// opening while a save is in flight must never wipe another editor's unsaved
// typing by adopting an older saved snapshot over a newer live copy.
test.describe.configure({ timeout: 120_000, retries: 0 });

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

async function listVersions(page: Page, id: string) {
  const res = await page.request.get(
    "/_agent-native/actions/list-document-versions",
    {
      headers: ACTION_HEADERS,
      params: { documentId: id },
    },
  );
  const data = (await res.json()) as {
    versions?: Array<{ content?: string; operation?: string }>;
  };
  return data.versions ?? [];
}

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

test.describe("adopt-document-snapshot preserves unsaved typing", () => {
  for (const revMode of ["body0", "body1"] as const) {
    test(`second tab opening while Tab A has unsaved typing (${revMode}, insert + word replace)`, async ({
      page,
      context,
    }) => {
      const tag = `tab_${revMode}_${Date.now().toString(36).slice(-4)}`;
      const id = await createPage(
        page,
        `adopt-second-tab-${tag}`,
        "P1 init alpha\n\nP2 replaceMe beta\n\nP3 tail gamma",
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
      const collabPush1 = a.waitForResponse(
        (res) =>
          res.url().includes("/_agent-native/collab/") &&
          res.url().endsWith("/update") &&
          res.status() === 200,
      );
      await selectText(a, "P3 tail gamma", "after");
      await a.keyboard.type(` ${inserted}`, { delay: 12 });
      await collabPush1;

      const collabPush2 = a.waitForResponse(
        (res) =>
          res.url().includes("/_agent-native/collab/") &&
          res.url().endsWith("/update") &&
          res.status() === 200,
      );
      await selectText(a, "replaceMe", "select");
      await a.keyboard.type(replaced, { delay: 12 });
      await collabPush2;

      expect((await getDocument(page, id)).content ?? "").not.toContain(
        inserted,
      );

      // Opening Tab B in front backgrounds Tab A, making Tab B reconcile lead.
      const b = await tabs.open("B", id);
      await tabs.showOnly(b);
      await expectEditorReady(b);
      // fixed-sleep-ok: verifies Tab B's post-open reconcile does not wipe unsaved live typing
      await b.waitForTimeout(1800);

      const bText = (await readLines(b)).join("\n");
      expect(bText).toContain(inserted);
      expect(bText).toContain(replaced);
      expect(bText).not.toContain("replaceMe");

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
      // fixed-sleep-ok: ensures no endless adopt-document-snapshot retry loop after settle
      await a.waitForTimeout(1500);
      expect(adoptCalls - adoptBeforeQuiet).toBe(0);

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
    const tag = `peer_${Date.now().toString(36).slice(-4)}`;
    const id = await createPage(
      page,
      `adopt-second-person-${tag}`,
      "P1 shared alpha\n\nP2 shared beta",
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
    const collabPush = a.waitForResponse(
      (res) =>
        res.url().includes("/_agent-native/collab/") &&
        res.url().endsWith("/update") &&
        res.status() === 200,
    );
    await selectText(a, "P2 shared beta", "after");
    await a.keyboard.type(` ${unsaved}`, { delay: 12 });
    await collabPush;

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
      // fixed-sleep-ok: verifies peer's post-open reconcile does not wipe owner's unsaved typing
      await peer.peerPage.waitForTimeout(3000);

      expect((await readLines(peer.peerPage)).join("\n")).toContain(unsaved);
      expect((await readLines(a)).join("\n")).toContain(unsaved);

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

  test("agent insert, change, and delete still land when no tab is open", async ({
    page,
    context,
  }) => {
    const tag = `agent_${Date.now().toString(36).slice(-4)}`;
    const id = await createPage(
      page,
      `adopt-agent-closed-${tag}`,
      "KeepA one\n\nDeleteMe two\n\nChangeMe three",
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
        { find: "\n\nDeleteMe two", replace: "" },
        {
          find: "ChangeMe three",
          replace: `Changed_${tag}\n\nInserted_${tag}`,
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
    expect(await listVersions(page, id)).not.toHaveLength(0);
  });
});
