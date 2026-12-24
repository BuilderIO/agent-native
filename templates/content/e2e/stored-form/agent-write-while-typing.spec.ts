import { expect, test, type Page, type Route } from "@playwright/test";

import { GATE_ARM } from "../gate-arm";
import {
  ACTIVE_EDITOR,
  AgentClient,
  createPage,
  EDITOR_BODY,
  getActionResponse,
  getDocument,
  Markers,
  noiseFailures,
  PAGE_PARAGRAPHS,
  TabSet,
  typeAtParagraphEnd,
} from "../helpers";

// SF-02: a tab is still taking an agent's edit in when a newer save lands. The
// tab's own answer for the agent's edit is held, so the newer save always
// cancels that step, and the tab's follow-up saves must still carry the edit.

test.describe.configure({ retries: 0, timeout: 180_000 });
// oracle-change: the server refuses this step for a page on its live copy, so the gate-on arm has nothing to run
test.skip(
  GATE_ARM === "on",
  "This is the save path of a page that does not write through its live copy.",
);

const [ALPHA, , CHARLIE, DELTA] = PAGE_PARAGRAPHS;
const SAVED_WITHIN_MS = 30_000;
// Longer than the follow-up save's delay and its retries behind a held save.
const SETTLE_MS = 8_000;

function actionPath(name: string) {
  return (url: URL) => url.pathname === `/_agent-native/actions/${name}`;
}

/** Holds requests at the tab until `open()`, then sends them on unchanged. */
async function hold(page: Page, match: (url: URL) => boolean) {
  let open!: () => void;
  const opened = new Promise<void>((resolve) => (open = resolve));
  await page.route(match, async (route: Route) => {
    if (route.request().method() === "POST") await opened;
    await route.continue();
  });
  return { open };
}

/**
 * The server takes the tab's adoption proposal at once, but the tab neither
 * gets the answer nor reads the adopted text through live sync until release.
 */
async function holdAdoption(page: Page, agentMarker: string) {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let answered = 0;
  let holding = true;
  await page.route(actionPath("adopt-document-snapshot"), async (route) => {
    const response = await route.fetch();
    answered += 1;
    await released;
    await route.fulfill({ response });
  });
  await page.route(
    (url) => url.pathname === "/_agent-native/poll",
    async (route) => {
      if (!holding) return route.continue();
      const response = await route.fetch();
      const body = await response.json();
      body.events = (body.events ?? []).filter(
        (event: { source?: string; update?: string }) =>
          !(
            event.source === "collab" &&
            event.update &&
            Buffer.from(event.update, "base64").includes(agentMarker)
          ),
      );
      await route.fulfill({ response, json: body });
    },
  );
  await page.route(
    (url) => /^\/_agent-native\/collab\/[^/]+\/state$/.test(url.pathname),
    (route) => (holding ? route.abort() : route.continue()),
  );
  return {
    answered: () => answered,
    release() {
      holding = false;
      release();
    },
  };
}

for (const typing of ["during", "again", "slow", "none", "after"] as const) {
  const name = {
    during: "the person types while the agent's edit is taken in",
    again: "the person types again before that typing has saved",
    slow: "that typing's save is slow to answer",
    none: "the person types nothing",
    after: "the person types afterwards",
  }[typing];

  test(
    `an agent's edit survives a newer save when ${name}`,
    { tag: "@SF-02" },
    async ({ context }, testInfo) => {
      const tabs = await TabSet.create(context);
      const reader = await context.newPage();
      const id = await createPage(reader, `SF-02 adopt ${typing}`, EDITOR_BODY);
      const markers = new Markers();
      const a = await tabs.open("A", id);
      const b = await tabs.open("B", id);
      // A leads, so A sends the follow-up save.
      await tabs.showOnly(a);

      // What tab A actually sends, and when.
      const started = Date.now();
      const trail: string[] = [];
      const note = (line: string) =>
        trail.push(`${((Date.now() - started) / 1000).toFixed(2)} ${line}`);
      let agentText = "";
      // A body without the agent's text, saved on a base that holds it, reads
      // as the person deleting that text.
      const overwrites: string[] = [];
      const diverted: string[] = [];
      a.on("request", (request) => {
        const path = new URL(request.url()).pathname;
        if (!path.endsWith("/actions/update-document")) return;
        const data = JSON.parse(request.postData() ?? "{}") as {
          content?: string;
          authoredBaseContent?: string;
        };
        if (
          agentText &&
          typeof data.content === "string" &&
          !data.content.includes(agentText) &&
          data.authoredBaseContent?.includes(agentText)
        )
          overwrites.push(data.content);
        note(
          `A sends save: body=${data.content !== undefined} agentText=${data.content?.includes(agentText)} base=${data.authoredBaseContent === undefined ? "none" : data.authoredBaseContent.includes(agentText) ? "with-agent" : "older"}`,
        );
      });
      a.on("response", async (response) => {
        const path = new URL(response.url()).pathname;
        if (!/actions\/(update-document|adopt-document-snapshot)$/.test(path))
          return;
        const text = await response.text().catch(() => "");
        if (/"preservationRequired":true|"displaced-preserved"/.test(text))
          diverted.push(text.slice(0, 200));
        note(
          `A gets ${path.split("/").pop()} ${response.status()} ${/"preservationRequired":true|"bodyIntentOutcome":\{"status":"[a-z-]+"/.exec(text)?.[0] ?? ""}`,
        );
      });

      const body = async () => (await getDocument(reader, id)).content ?? "";
      const saved = (marker: string) =>
        expect
          .poll(body, { timeout: SAVED_WITHIN_MS, message: `${marker} saved` })
          .toContain(marker);

      const before = markers.next("B");
      await typeAtParagraphEnd(b, CHARLIE, ` ${before}`);
      await saved(before);
      await expect(a.locator(ACTIVE_EDITOR)).toContainText(before);
      // fixed-sleep-ok: lets A's save timers finish so none is pending when the agent writes
      await a.waitForTimeout(SETTLE_MS);

      const agent = markers.next("Agent");
      agentText = agent;
      const adoption = await holdAdoption(a, agent);
      await AgentClient.editOnce(
        reader,
        id,
        DELTA,
        `Delta paragraph edited by the agent ${agent}.`,
      );
      await expect
        .poll(adoption.answered, {
          timeout: SAVED_WITHIN_MS,
          message: "the server took A's adoption proposal",
        })
        .toBeGreaterThan(0);
      await expect(a.locator(ACTIVE_EDITOR)).not.toContainText(agent);

      let releaseSaves = () => {};
      if (typing !== "none" && typing !== "after") {
        const updates = await hold(a, (url) =>
          /^\/_agent-native\/collab\/[^/]+\/update$/.test(url.pathname),
        );
        const saves = await hold(a, actionPath("update-document"));
        releaseSaves = () => {
          updates.open();
          saves.open();
        };
        await typeAtParagraphEnd(a, ALPHA, ` ${markers.next("A")}`);
      }

      // The newer save. B must hold the agent's text first, as a second
      // reader of the page would. A hidden tab may not sync, so B comes into
      // view to read and type while A still holds the adoption.
      await tabs.showAll();
      await expect(b.locator(ACTIVE_EDITOR)).toContainText(agent, {
        timeout: SAVED_WITHIN_MS,
      });
      const newer = markers.next("B");
      const read = a.waitForResponse(
        async (response) =>
          actionPath("get-document")(new URL(response.url())) &&
          (await response.text().catch(() => "")).includes(newer),
        { timeout: SAVED_WITHIN_MS },
      );
      await typeAtParagraphEnd(b, CHARLIE, ` ${newer}`);
      await saved(newer);
      // Back to A alone, so A leads again when the adoption is released.
      await tabs.showOnly(a);
      await read;
      await expect(a.locator(ACTIVE_EDITOR)).toContainText(newer);
      await expect(a.locator(ACTIVE_EDITOR)).not.toContainText(agent);

      note("release");
      adoption.release();
      await expect(a.locator(ACTIVE_EDITOR)).toContainText(agent);
      if (typing === "again")
        await typeAtParagraphEnd(a, ALPHA, ` ${markers.next("A")}`);
      // fixed-sleep-ok: the wait between taking the text in and freeing A's writes is the delay under test
      await a.waitForTimeout(typing === "slow" ? SETTLE_MS : 500);
      releaseSaves();
      if (typing === "after") {
        // fixed-sleep-ok: gives A's timed follow-up save time to run before the person types again
        await a.waitForTimeout(SETTLE_MS);
        await typeAtParagraphEnd(a, ALPHA, ` ${markers.next("A")}`);
      }
      // fixed-sleep-ok: A's follow-up save is timed and sends no signal when there is nothing to send
      await a.waitForTimeout(SETTLE_MS);
      await tabs.settled();
      // B catches up on everything A wrote while B was out of view.
      await tabs.showAll();

      const savedBody = await body();
      const versions = (await (
        await getActionResponse(reader, "list-document-versions", {
          documentId: id,
        })
      ).json()) as { versions?: Array<{ content?: string }> };
      const records = [...tabs.tabs.values()];
      const evidence = {
        typing,
        trail,
        savedBody,
        markers: markers.all,
        missingFromSavedBody: markers.all.filter((m) => !savedBody.includes(m)),
        versions: versions.versions?.length,
        versionsHoldingTheAgentText: versions.versions?.filter((v) =>
          v.content?.includes(agent),
        ).length,
        toasts: records.map((r) => ({ tab: r.label, toasts: r.errorToasts })),
      };
      console.log(`EVIDENCE ${JSON.stringify(evidence)}`);
      await testInfo.attach("evidence", {
        body: JSON.stringify(evidence, null, 2),
        contentType: "application/json",
      });

      expect
        .soft(overwrites, "A saved over the agent's text as if it deleted it")
        .toEqual([]);
      expect
        .soft(diverted, "the server diverted a save of A's to History")
        .toEqual([]);

      // The saved body, then the other tab, then this tab reopened.
      for (const marker of markers.all)
        expect.soft(savedBody, `saved body keeps ${marker}`).toContain(marker);
      for (const marker of markers.all)
        await expect
          .soft(b.locator(ACTIVE_EDITOR), `tab B keeps ${marker}`)
          .toContainText(marker);
      for (const marker of markers.all)
        await expect
          .soft(a.locator(ACTIVE_EDITOR), `tab A keeps ${marker}`)
          .toContainText(marker);
      await a.reload();
      for (const marker of markers.all)
        await expect
          .soft(a.locator(ACTIVE_EDITOR), `reopened A keeps ${marker}`)
          .toContainText(marker);
      expect
        .soft(
          noiseFailures(records),
          "recovery notices, error toasts or saves sent to History",
        )
        .toEqual([]);
    },
  );
}
