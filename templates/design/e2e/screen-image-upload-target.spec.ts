import path from "node:path";

import { type Page } from "@playwright/test";
import * as Y from "yjs";

import { appPath, designFrame } from "./helpers";
import { expect, test, type App } from "./rails";

const IMAGE_FIXTURE = path.resolve(
  import.meta.dirname,
  "fixtures/async-image-upload-probe.png",
);
const SCREEN_A_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Screen A</title></head><body data-agent-native-layer-name="Screen A" style="margin:0;background-color:#253b50"><main>Screen A source</main></body></html>`;
const SCREEN_B_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Screen B</title></head><body data-agent-native-layer-name="Screen B" style="margin:0;background-color:#805500"><main>Screen B source</main></body></html>`;

type DesignRecord = {
  files?: Array<{ id: string; filename: string; content?: string }>;
};

async function postAction(
  page: Page,
  name: string,
  input: Record<string, unknown>,
) {
  const response = await page.request.post(
    appPath(`/_agent-native/actions/${name}`),
    { data: input },
  );
  if (!response.ok()) {
    throw new Error(`${name}: ${response.status()} ${await response.text()}`);
  }
  return response.json();
}

async function createTwoScreenDesign(app: App) {
  const designId = await app.seed(SCREEN_A_HTML, {
    title: "Screen root delayed image upload",
    files: { "screen-b.html": SCREEN_B_HTML },
  });
  const seeded = await readDesign(app.page, designId);
  const indexId = seeded.files?.find(
    (file) => file.filename === "index.html",
  )?.id;
  await postAction(app.page, "update-file", {
    id: indexId,
    filename: "screen-a.html",
  });
  const design = await readDesign(app.page, designId);
  const screenAId = design.files?.find(
    (file) => file.filename === "screen-a.html",
  )?.id;
  const screenBId = design.files?.find(
    (file) => file.filename === "screen-b.html",
  )?.id;
  if (!screenAId || !screenBId) throw new Error("Screen files were not saved");
  return { designId, screenAId, screenBId };
}

async function readDesign(page: Page, designId: string) {
  const response = await page.request.get(
    appPath(
      `/_agent-native/actions/get-design?id=${encodeURIComponent(designId)}`,
    ),
  );
  if (!response.ok()) throw new Error(`get-design: ${await response.text()}`);
  return (await response.json()) as DesignRecord;
}

async function readScreenHtml(page: Page, designId: string, screenId: string) {
  const design = await readDesign(page, designId);
  const html = design.files?.find((file) => file.id === screenId)?.content;
  if (typeof html !== "string") throw new Error("Screen source was not saved");
  return html;
}

async function readCollabContent(page: Page, screenId: string) {
  const response = await page.request.get(
    appPath(`/_agent-native/collab/${encodeURIComponent(screenId)}/state`),
  );
  if (!response.ok()) {
    throw new Error(
      `collab state: ${response.status()} ${await response.text()}`,
    );
  }
  const payload = (await response.json()) as { state?: string };
  if (!payload.state) throw new Error("collab state returned no document");
  const document = new Y.Doc();
  try {
    Y.applyUpdate(document, Buffer.from(payload.state, "base64"));
    return document.getText("content").toString();
  } finally {
    document.destroy();
  }
}

async function readBodyFill(page: Page, html: string) {
  return page.evaluate((source) => {
    const doc = new DOMParser().parseFromString(source, "text/html");
    const body = doc.body;
    return {
      backgroundColor: body.style.backgroundColor,
      backgroundImage: body.style.backgroundImage,
      sourceText: body.textContent?.trim() ?? "",
    };
  }, html);
}

async function waitForGate(gate: Promise<void>, label: string) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      gate,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error(`Timed out waiting for ${label}`)),
          45_000,
        );
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

test("delayed Screen-root image upload stays with its original Screen", async ({
  app,
  page,
}) => {
  test.setTimeout(120_000);
  const { designId, screenAId, screenBId } = await createTwoScreenDesign(app);
  app.allowFailure(
    /^http 409 POST \/_agent-native\/actions\/update-file$/,
    "the test makes the upload's save conflict with a concurrent edit",
  );
  app.allowFailure(
    /^console\.error Failed to load resource: the server responded with a status of 409 \(\)$/,
    "the versioned mirror-only save intentionally returns a conflict",
  );
  app.allowFailure(
    /^error toast This page changed elsewhere\. Your last edit was not saved\.$/,
    "the conflict is reported to the user",
  );
  const uploadTimeline: Array<Record<string, unknown>> = [];
  const timelineStart = Date.now();
  let observedRequestSequence = 0;
  page.on("request", (request) => {
    const url = request.url();
    if (!url.includes("/_agent-native/actions/")) return;
    const action = url.split("/_agent-native/actions/")[1]?.split(/[?#]/)[0];
    if (action === "get-design") {
      uploadTimeline.push({
        ms: Date.now() - timelineStart,
        sequence: observedRequestSequence++,
        event: "browser-get-design-request",
      });
      return;
    }
    if (action !== "update-file") return;
    let body: Record<string, unknown> = {};
    try {
      body = request.postDataJSON() as Record<string, unknown>;
    } catch {
      // The request observation is diagnostic; the actual request remains
      // authoritative and is asserted through its response and saved source.
    }
    const content = typeof body.content === "string" ? body.content : "";
    uploadTimeline.push({
      ms: Date.now() - timelineStart,
      sequence: observedRequestSequence++,
      event: "browser-update-file-request",
      fileId: body.id,
      expectedVersionHash: body.expectedVersionHash ?? null,
      syncCollab: body.syncCollab ?? null,
      hasConcurrentMarker: content.includes(
        "Screen A source updated during upload",
      ),
      hasUploadUrl: /qa-import-assets/.test(content),
      contentLength: content.length,
    });
  });
  page.on("response", (response) => {
    const url = response.url();
    if (url.includes("/_agent-native/actions/update-file")) {
      const request = response.request();
      let fileId: unknown;
      try {
        fileId = (request.postDataJSON() as Record<string, unknown>).id;
      } catch {
        return;
      }
      if (fileId !== screenAId) return;
      void response
        .json()
        .then((body: Record<string, unknown>) => {
          uploadTimeline.push({
            ms: Date.now() - timelineStart,
            event: "browser-update-file-response",
            status: response.status(),
            versionHash: body.versionHash ?? null,
            skippedStaleMirror: body.skippedStaleMirror ?? false,
            skippedStaleOperation: body.skippedStaleOperation ?? false,
          });
        })
        .catch(() => {});
      return;
    }
    if (!url.includes("/_agent-native/actions/get-design")) return;
    const sequence = observedRequestSequence++;
    void response
      .json()
      .then((body: DesignRecord) => {
        const file = body.files?.find((entry) => entry.id === screenAId);
        if (!file) return;
        uploadTimeline.push({
          ms: Date.now() - timelineStart,
          sequence,
          event: "browser-get-design-response",
          screenAHasConcurrentMarker:
            file.content?.includes("Screen A source updated during upload") ??
            null,
          screenAContentLength: file.content?.length ?? null,
          screenAUpdatedAt: (file as { updatedAt?: string }).updatedAt ?? null,
        });
      })
      .catch(() => {});
  });
  let releaseUpload!: () => void;
  let releaseScreenACollabPoll!: () => void;
  let releaseBrowserDesignReads!: () => void;
  let markUploadStarted!: () => void;
  let markUploadCompleted!: () => void;
  let markScreenACollabPollObserved!: () => void;
  let markScreenACollabPollCompleted!: () => void;
  let holdNextScreenACollabPoll = false;
  let screenACollabPollHeld = false;
  let holdBrowserDesignReads = false;
  const uploadGate = new Promise<void>((resolve) => {
    releaseUpload = resolve;
  });
  const screenACollabPollReleaseGate = new Promise<void>((resolve) => {
    releaseScreenACollabPoll = resolve;
  });
  const screenACollabPollObserved = new Promise<void>((resolve) => {
    markScreenACollabPollObserved = resolve;
  });
  const screenACollabPollCompleted = new Promise<void>((resolve) => {
    markScreenACollabPollCompleted = resolve;
  });
  const browserDesignReadGate = new Promise<void>((resolve) => {
    releaseBrowserDesignReads = resolve;
  });
  const uploadStarted = new Promise<void>((resolve) => {
    markUploadStarted = resolve;
  });
  const uploadCompleted = new Promise<void>((resolve) => {
    markUploadCompleted = resolve;
  });
  let uploadStatus: number | undefined;
  let uploadBody: string | undefined;
  let uploadRouteError: string | undefined;
  const uploadRoute = "**/_agent-native/actions/upload-image";
  const pollRoute = "**/_agent-native/poll?*";
  const eventsRoute = "**/_agent-native/events*";
  const designReadRoute = "**/_agent-native/actions/get-design*";
  // The client also reads get-design inside batches; an unheld batch leaks the concurrent edit.
  const batchedReadRoute = "**/_agent-native/actions/get-actions-batch*";

  try {
    await page.route(eventsRoute, async (route) => {
      await route.fulfill({ status: 204, body: "" });
    });
    await page.route(pollRoute, async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      const payload = JSON.parse(body) as {
        events?: Array<{ source?: string; docId?: string }>;
      };
      const events = payload.events ?? [];
      const hasScreenACollabEvent = events.some(
        (event) => event.source === "collab" && event.docId === screenAId,
      );
      if (holdNextScreenACollabPoll && hasScreenACollabEvent) {
        holdNextScreenACollabPoll = false;
        screenACollabPollHeld = true;
        markScreenACollabPollObserved();
        uploadTimeline.push({
          ms: Date.now() - timelineStart,
          event: "screen-a-collab-poll-held",
        });
        try {
          await waitForGate(
            screenACollabPollReleaseGate,
            "Screen A collaboration poll release",
          );
          await route.fulfill({ response, body });
          uploadTimeline.push({
            ms: Date.now() - timelineStart,
            event: "screen-a-collab-poll-released",
          });
        } finally {
          markScreenACollabPollCompleted();
        }
        return;
      }
      await route.fulfill({ response, body });
    });
    await app.open(designId);
    await page.route(designReadRoute, async (route) => {
      if (!holdBrowserDesignReads) {
        await route.continue();
        return;
      }
      const response = await route.fetch();
      const body = await response.text();
      let screenAHasConcurrentMarker: boolean | null = null;
      try {
        const design = JSON.parse(body) as DesignRecord;
        const file = design.files?.find((entry) => entry.id === screenAId);
        screenAHasConcurrentMarker =
          file?.content?.includes("Screen A source updated during upload") ??
          null;
      } catch {
        screenAHasConcurrentMarker = null;
      }
      uploadTimeline.push({
        ms: Date.now() - timelineStart,
        event: "browser-get-design-held",
        screenAHasConcurrentMarker,
      });
      await waitForGate(browserDesignReadGate, "browser get-design release");
      await route.fulfill({ response, body });
    });
    await page.route(batchedReadRoute, async (route) => {
      const readsDesign = (route.request().postData() ?? "").includes(
        '"action":"get-design"',
      );
      if (holdBrowserDesignReads && readsDesign) {
        await waitForGate(
          browserDesignReadGate,
          "browser batched get-design release",
        );
      }
      await route.continue();
    });
    const layers = page.getByRole("tree", { name: "Layers" });
    const screens = layers.locator('[role="treeitem"][aria-level="1"]');
    await expect(screens).toHaveCount(2);

    // oracle-change: a Layers row is one treeitem with no inner row button, so the treeitem itself is clicked.
    const selectScreen = async (name: "Screen A" | "Screen B") => {
      const row = screens.filter({ hasText: name });
      await row.click();
      await expect(row).toHaveAttribute("aria-selected", "true");
      return row;
    };

    const screenARow = await selectScreen("Screen A");
    const fill = page
      .locator("section")
      .filter({
        has: page.getByRole("heading", { name: "Fill", exact: true }),
      })
      .first();
    await fill.getByRole("button", { name: "Open color picker" }).click();
    await page
      .getByRole("dialog", { name: "Color picker" })
      .getByRole("button", { name: "Image", exact: true })
      .click();
    await page.getByRole("button", { name: "Choose image…" }).click();

    await page.route(uploadRoute, async (route) => {
      try {
        markUploadStarted();
        await waitForGate(uploadGate, "upload response release");
        const response = await route.fetch();
        uploadStatus = response.status();
        uploadBody = await response.text();
        await route.fulfill({
          status: uploadStatus,
          headers: response.headers(),
          body: uploadBody,
        });
      } catch (error) {
        uploadRouteError =
          error instanceof Error ? error.message : String(error);
        throw error;
      } finally {
        markUploadCompleted();
      }
    });

    const clientResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes("/_agent-native/actions/upload-image"),
      { timeout: 45_000 },
    );
    await page
      .locator('input[type="file"][accept="image/*"]')
      .setInputFiles(IMAGE_FIXTURE);
    await uploadStarted;
    expect(
      await readBodyFill(page, await readScreenHtml(page, designId, screenAId)),
    ).toMatchObject({
      backgroundImage: "",
      sourceText: "Screen A source",
    });

    // oracle-change: the image pane has no Image URL textbox any more, so the open picker is identified by its Choose image button
    const imagePicker = page.getByRole("dialog").filter({
      has: page.getByRole("button", { name: "Choose image…" }),
    });
    await expect(imagePicker).toBeVisible();
    // oracle-change: the Layers heading is now a collapse toggle, so clicking it would hide the tree; Escape closes the picker without touching the Layers tree.
    await page.keyboard.press("Escape");
    await expect(imagePicker).toBeHidden();
    const screenBRow = await selectScreen("Screen B");
    const screenBHtmlBefore = await readScreenHtml(page, designId, screenBId);
    await expect
      .poll(() =>
        designFrame(page, screenBId)
          .locator("body")
          .evaluate((body) => getComputedStyle(body).backgroundColor),
      )
      .toBe("rgb(128, 85, 0)");

    const screenAHtmlBeforeEdit = await readScreenHtml(
      page,
      designId,
      screenAId,
    );
    // A stale save is three-way merged onto the live source and resent, so an
    // edit elsewhere in the Screen would merge cleanly with the upload. The
    // concurrent edit also recolours the root fill, right where the upload
    // appends its background image, which makes the two a same-spot conflict.
    const screenAHtmlWithConcurrentEdit = screenAHtmlBeforeEdit
      .replace("Screen A source", "Screen A source updated during upload")
      .replace("background-color:#253b50", "background-color:#2e4a62");
    expect(screenAHtmlWithConcurrentEdit).not.toBe(screenAHtmlBeforeEdit);
    expect(screenAHtmlWithConcurrentEdit).toContain("#2e4a62");
    holdNextScreenACollabPoll = true;
    holdBrowserDesignReads = true;
    const externalUpdateResult = await postAction(page, "update-file", {
      id: screenAId,
      content: screenAHtmlWithConcurrentEdit,
    });
    uploadTimeline.push({
      ms: Date.now() - timelineStart,
      event: "external-update-action-response",
      versionHash: externalUpdateResult?.versionHash ?? null,
      skippedStaleMirror: externalUpdateResult?.skippedStaleMirror ?? false,
    });
    await expect
      .poll(() => readScreenHtml(page, designId, screenAId))
      .toContain("Screen A source updated during upload");
    await waitForGate(screenACollabPollObserved, "Screen A collaboration poll");
    expect(screenACollabPollHeld).toBe(true);
    expect(await readBodyFill(page, screenBHtmlBefore)).toMatchObject({
      backgroundColor: "rgb(128, 85, 0)",
      backgroundImage: "",
      sourceText: "Screen B source",
    });

    uploadTimeline.push({
      ms: Date.now() - timelineStart,
      event: "upload-response-released",
      screenACollabPollHeld: screenACollabPollHeld,
      browserHadObservedConcurrentMarker: uploadTimeline.some(
        (event) =>
          event.event === "browser-get-design-response" &&
          event.screenAHasConcurrentMarker === true,
      ),
    });
    const staleUpdateResponsePromise = page.waitForResponse(
      (response) => {
        if (!response.url().includes("/_agent-native/actions/update-file")) {
          return false;
        }
        try {
          const body = response.request().postDataJSON() as Record<
            string,
            unknown
          >;
          return (
            body.id === screenAId &&
            /qa-import-assets/.test(String(body.content ?? ""))
          );
        } catch {
          return false;
        }
      },
      { timeout: 45_000 },
    );
    releaseUpload();
    const uploadResponse = await clientResponsePromise;
    await uploadCompleted;
    expect(uploadStatus, uploadBody).toBe(200);
    expect(uploadRouteError).toBeUndefined();
    const clientBody = await uploadResponse.text();
    expect(uploadResponse.status(), clientBody).toBe(200);
    const payload = JSON.parse(clientBody || "{}") as {
      url?: string;
    };
    expect(payload.url).toMatch(/^\/api\/qa-import-assets\//);
    const staleUpdateResponse = await staleUpdateResponsePromise;
    const staleUpdateBody = await staleUpdateResponse.text();
    const staleUpdateResult = JSON.parse(staleUpdateBody) as {
      skippedStaleMirror?: boolean;
    };
    if (staleUpdateResponse.status() === 200) {
      expect(staleUpdateResult.skippedStaleMirror).toBe(true);
    } else {
      expect(staleUpdateResponse.status(), staleUpdateBody).toBe(409);
    }
    // oracle-change: Base UI toasts also announce their title in a hidden alert, so the visible toast is read from the Notifications region.
    await expect(
      page
        .getByRole("region", { name: /^Notifications/ })
        .getByText(
          "This page changed elsewhere. Your last edit was not saved.",
          { exact: true },
        ),
    ).toBeVisible();
    const staleUploadSave = uploadTimeline.find(
      (event) =>
        event.event === "browser-update-file-request" &&
        event.fileId === screenAId &&
        event.hasUploadUrl === true,
    );
    expect(staleUploadSave).toBeDefined();
    expect(staleUploadSave?.hasConcurrentMarker).toBe(false);
    expect(typeof staleUploadSave?.expectedVersionHash).toBe("string");
    const staleUploadSaveSequence = staleUploadSave?.sequence;
    expect(typeof staleUploadSaveSequence).toBe("number");
    expect(
      uploadTimeline.some(
        (event) =>
          event.event === "browser-get-design-response" &&
          event.screenAHasConcurrentMarker === true &&
          typeof event.sequence === "number" &&
          typeof staleUploadSaveSequence === "number" &&
          event.sequence < staleUploadSaveSequence,
      ),
    ).toBe(false);
    expect(
      uploadTimeline.some(
        (event) =>
          event.event === "browser-update-file-request" &&
          event.fileId === screenAId &&
          event.hasConcurrentMarker === false &&
          typeof event.expectedVersionHash === "string",
      ),
    ).toBe(true);
    releaseBrowserDesignReads();
    holdBrowserDesignReads = false;
    releaseScreenACollabPoll();
    await screenACollabPollCompleted;
    await expect
      .poll(() => designFrame(page, screenAId).locator("body").textContent())
      .toContain("Screen A source updated during upload");
    const screenAHtmlAfterUpload = await readScreenHtml(
      page,
      designId,
      screenAId,
    );
    const screenBHtmlAfterUpload = await readScreenHtml(
      page,
      designId,
      screenBId,
    );
    const screenBPreviewAfterUpload = await designFrame(page, screenBId)
      .locator("body")
      .evaluate((body) => ({
        backgroundColor: getComputedStyle(body).backgroundColor,
        backgroundImage: getComputedStyle(body).backgroundImage,
        text: body.querySelector("main")?.textContent?.trim() ?? "",
      }));
    const selectedLayersAfterUpload = await screens.evaluateAll((rows) =>
      rows
        .filter((row) => row.getAttribute("aria-selected") === "true")
        .map((row) => row.textContent?.replace(/\s+/g, " ").trim() ?? ""),
    );
    console.log(
      "screen-image-upload-target-after-release",
      JSON.stringify({
        rejectedImageUrl: payload.url,
        screenAHasUpload: screenAHtmlAfterUpload.includes(payload.url!),
        screenAHasInterveningEdit: screenAHtmlAfterUpload.includes(
          "Screen A source updated during upload",
        ),
        screenBSourceUnchanged: screenBHtmlAfterUpload === screenBHtmlBefore,
        screenBPreview: screenBPreviewAfterUpload,
        selectedLayers: selectedLayersAfterUpload,
      }),
    );
    console.log(
      "screen-image-upload-target-version-timeline",
      JSON.stringify(uploadTimeline),
    );
    await expect
      .poll(() => readScreenHtml(page, designId, screenBId))
      .toBe(screenBHtmlBefore);
    await expect(screenBRow).toHaveAttribute("aria-selected", "true");
    expect(selectedLayersAfterUpload).toHaveLength(1);
    expect(selectedLayersAfterUpload[0]).toContain("Screen b");
    await expect
      .poll(() =>
        designFrame(page, screenBId)
          .locator("body")
          .evaluate((body) => ({
            backgroundColor: getComputedStyle(body).backgroundColor,
            backgroundImage: getComputedStyle(body).backgroundImage,
            text: body.querySelector("main")?.textContent?.trim() ?? "",
          })),
      )
      .toMatchObject({
        backgroundColor: "rgb(128, 85, 0)",
        backgroundImage: "none",
        text: "Screen B source",
      });
    await expect(screenARow).not.toHaveAttribute("aria-selected", "true");
    expect(screenAHtmlAfterUpload).not.toContain(payload.url!);
    expect(screenAHtmlAfterUpload).toContain(
      "Screen A source updated during upload",
    );

    const retryScreenARow = await selectScreen("Screen A");
    await expect(retryScreenARow).toHaveAttribute("aria-selected", "true");
    const retryFill = page
      .locator("section")
      .filter({
        has: page.getByRole("heading", { name: "Fill", exact: true }),
      })
      .first();
    await retryFill.getByRole("button", { name: "Open color picker" }).click();
    await page
      .getByRole("dialog", { name: "Color picker" })
      .getByRole("button", { name: "Image", exact: true })
      .click();
    await page.getByRole("button", { name: "Choose image…" }).click();
    const retryUploadResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes("/_agent-native/actions/upload-image"),
      { timeout: 45_000 },
    );
    await page
      .locator('input[type="file"][accept="image/*"]')
      .setInputFiles(IMAGE_FIXTURE);
    const retryUploadResponse = await retryUploadResponsePromise;
    const retryUploadBody = await retryUploadResponse.text();
    expect(retryUploadResponse.status(), retryUploadBody).toBe(200);
    const retryPayload = JSON.parse(retryUploadBody) as { url?: string };
    expect(retryPayload.url).toMatch(/^\/api\/qa-import-assets\//);
    await expect
      .poll(
        async () =>
          (
            await readBodyFill(
              page,
              await readScreenHtml(page, designId, screenAId),
            )
          ).backgroundImage,
      )
      .toContain(retryPayload.url!);
    const screenAHtmlAfterRetry = await readScreenHtml(
      page,
      designId,
      screenAId,
    );
    expect(screenAHtmlAfterRetry).toContain(
      "Screen A source updated during upload",
    );
    expect(screenAHtmlAfterRetry).toContain(retryPayload.url!);
    expect(await readScreenHtml(page, designId, screenBId)).toBe(
      screenBHtmlBefore,
    );
    await page.reload();
    await expect
      .poll(async () => readScreenHtml(page, designId, screenAId))
      .toContain("Screen A source updated during upload");
    await expect
      .poll(async () => readScreenHtml(page, designId, screenAId))
      .toContain(retryPayload.url!);
    expect(await readScreenHtml(page, designId, screenBId)).toBe(
      screenBHtmlBefore,
    );
  } finally {
    releaseUpload?.();
    releaseScreenACollabPoll?.();
    releaseBrowserDesignReads?.();
    await Promise.race([
      uploadCompleted,
      new Promise<void>((resolve) => setTimeout(resolve, 5_000)),
    ]);
    if (screenACollabPollHeld) {
      await Promise.race([
        screenACollabPollCompleted,
        new Promise<void>((resolve) => setTimeout(resolve, 5_000)),
      ]);
    }
    await page.unrouteAll({ behavior: "wait" });
  }
});
test("active Screen upload conflict preserves SQL and live-collaboration source", async ({
  app,
  page,
}) => {
  test.setTimeout(120_000);
  const { designId, screenAId, screenBId } = await createTwoScreenDesign(app);
  app.allowFailure(
    /^http 409 POST \/_agent-native\/actions\/update-file$/,
    "the test makes the upload's save conflict with a concurrent edit",
  );
  app.allowFailure(
    /^console\.error Failed to load resource: the server responded with a status of 409 \(\)$/,
    "the versioned mirror-only save intentionally returns a conflict",
  );
  app.allowFailure(
    /^error toast This page changed elsewhere\. Your last edit was not saved\.$/,
    "the conflict is reported to the user",
  );
  const marker = "Screen A source updated during active upload";
  const timeline: Array<Record<string, unknown>> = [];
  let releaseUpload!: () => void;
  let markUploadStarted!: () => void;
  let uploadFinished!: () => void;
  let releaseBrowserReads!: () => void;
  let holdBrowserReads = false;
  let hideRemoteCollabEvents = false;
  let reloaded = false;
  let filteredCollabEvents = 0;
  const uploadGate = new Promise<void>((resolve) => {
    releaseUpload = resolve;
  });
  const uploadStarted = new Promise<void>((resolve) => {
    markUploadStarted = resolve;
  });
  const uploadDone = new Promise<void>((resolve) => {
    uploadFinished = resolve;
  });
  const browserReadGate = new Promise<void>((resolve) => {
    releaseBrowserReads = resolve;
  });
  const uploadRoute = "**/_agent-native/actions/upload-image";
  const designReadRoute = "**/_agent-native/actions/get-design*";
  const batchedReadRoute = "**/_agent-native/actions/get-actions-batch*";
  const pollRoute = "**/_agent-native/poll?*";
  const eventsRoute = "**/_agent-native/events*";
  const timelineStart = Date.now();
  page.on("request", (request) => {
    if (!request.url().includes("/_agent-native/actions/update-file")) return;
    let body: Record<string, unknown> = {};
    try {
      body = request.postDataJSON() as Record<string, unknown>;
    } catch {
      // Keep the diagnostic passive if a request body is not JSON.
    }
    const content = String(body.content ?? "");
    timeline.push({
      ms: Date.now() - timelineStart,
      event: "browser-update-file-request",
      fileId: body.id ?? null,
      syncCollab: body.syncCollab ?? null,
      hasMarker: content.includes(marker),
      hasUploadUrl: /qa-import-assets/.test(content),
      afterReload: reloaded,
    });
  });
  page.on("response", (response) => {
    if (!response.url().includes("/_agent-native/actions/update-file")) return;
    timeline.push({
      ms: Date.now() - timelineStart,
      event: "browser-update-file-response",
      status: response.status(),
    });
  });
  page.on("requestfailed", (request) => {
    if (!request.url().includes("/_agent-native/actions/update-file")) return;
    timeline.push({
      ms: Date.now() - timelineStart,
      event: "browser-update-file-request-failed",
      error: request.failure()?.errorText ?? null,
    });
  });
  page.on("pageerror", (error) => {
    timeline.push({
      ms: Date.now() - timelineStart,
      event: "browser-page-error",
      message: error.message,
    });
  });

  try {
    const initialHtml = await readScreenHtml(page, designId, screenAId);
    await postAction(page, "update-file", {
      id: screenAId,
      content: initialHtml,
      syncCollab: true,
    });

    await page.route(eventsRoute, async (route) => {
      await route.fulfill({ status: 204, body: "" });
    });
    await page.route(pollRoute, async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      if (!hideRemoteCollabEvents) {
        await route.fulfill({ response, body });
        return;
      }

      const payload = JSON.parse(body) as {
        events?: Array<{ source?: string; docId?: string }>;
        [key: string]: unknown;
      };
      const events = payload.events ?? [];
      const hidden = events.filter(
        (event) => event.source === "collab" && event.docId === screenAId,
      );
      filteredCollabEvents += hidden.length;
      if (hidden.length > 0) {
        timeline.push({
          ms: Date.now() - timelineStart,
          event: "filtered-screen-a-collab-events",
          count: hidden.length,
        });
      }
      await route.fulfill({
        response,
        body: JSON.stringify({
          ...payload,
          events: events.filter(
            (event) => event.source !== "collab" || event.docId !== screenAId,
          ),
        }),
      });
    });
    await page.route(designReadRoute, async (route) => {
      if (!holdBrowserReads) {
        await route.continue();
        return;
      }
      const response = await route.fetch();
      const body = await response.text();
      const design = JSON.parse(body) as DesignRecord;
      const source = design.files?.find((file) => file.id === screenAId);
      timeline.push({
        ms: Date.now() - timelineStart,
        event: "held-active-browser-design-read",
        hasMarker: source?.content?.includes(marker) ?? null,
      });
      await waitForGate(browserReadGate, "active browser get-design release");
      await route.fulfill({ response, body });
    });
    await page.route(batchedReadRoute, async (route) => {
      const readsDesign = (route.request().postData() ?? "").includes(
        '"action":"get-design"',
      );
      if (holdBrowserReads && readsDesign) {
        await waitForGate(
          browserReadGate,
          "active browser batched get-design release",
        );
      }
      await route.continue();
    });

    const collabStateResponsePromise = page
      .waitForResponse(
        (response) =>
          response.url().includes(`/_agent-native/collab/${screenAId}/state`),
        { timeout: 20_000 },
      )
      .then(async (response) => ({
        status: response.status(),
        body: (await response.json()) as { state?: string },
      }));
    await app.open(designId);
    const collabStateResponse = await collabStateResponsePromise;
    const collabState = collabStateResponse.body;
    expect(collabStateResponse.status).toBe(200);
    expect(collabState.state).toBeTruthy();
    timeline.push({
      ms: Date.now() - timelineStart,
      event: "screen-a-collab-state-ready",
      status: collabStateResponse.status,
      hasState: Boolean(collabState.state),
    });

    await page.route(uploadRoute, async (route) => {
      try {
        markUploadStarted();
        await waitForGate(uploadGate, "active upload response release");
        await route.continue();
      } finally {
        uploadFinished();
      }
    });

    const layers = page.getByRole("tree", { name: "Layers" });
    const screenARow = layers
      .locator('[role="treeitem"][aria-level="1"]')
      .filter({ hasText: "Screen A" });
    await screenARow.click();
    await expect(screenARow).toHaveAttribute("aria-selected", "true");
    const fill = page
      .locator("section")
      .filter({
        has: page.getByRole("heading", { name: "Fill", exact: true }),
      })
      .first();
    await fill.getByRole("button", { name: "Open color picker" }).click();
    await page
      .getByRole("dialog", { name: "Color picker" })
      .getByRole("button", { name: "Image", exact: true })
      .click();
    await page.getByRole("button", { name: "Choose image…" }).click();
    await page
      .locator('input[type="file"][accept="image/*"]')
      .setInputFiles(IMAGE_FIXTURE);
    await uploadStarted;

    // oracle-change: the image pane has no Image URL textbox any more, so the open picker is identified by its Choose image button
    const imagePicker = page.getByRole("dialog").filter({
      has: page.getByRole("button", { name: "Choose image…" }),
    });
    await expect(imagePicker).toBeVisible();
    // oracle-change: the Layers heading is now a collapse toggle, so clicking it would hide the tree; Escape closes the picker without touching the Layers tree.
    await page.keyboard.press("Escape");
    await expect(imagePicker).toBeHidden();
    const screenAShell = page.locator(
      `[data-screen-shell][data-frame-id="${screenAId}"]`,
    );
    await expect(screenAShell).toHaveAttribute(
      "data-screen-interact-mode",
      "false",
    );
    const screenTitle = screenAShell.locator("[data-frame-title]").first();
    await expect(screenTitle).toBeVisible();
    await expect(
      screenAShell.locator("iframe[data-design-preview-iframe]").first(),
    ).toBeVisible();
    await screenTitle.dblclick();
    await expect(
      screenAShell.locator("iframe[data-design-preview-iframe]").first(),
    ).toBeVisible();
    await page
      .locator('[data-design-bottom-toolbar] button[aria-label="Interact"]')
      .click();
    await expect(screenAShell).toHaveAttribute(
      "data-screen-interact-mode",
      "true",
    );
    // Interact has no Exit button of its own: the mode switch is the way back.
    const modeSwitch = page.locator("[data-design-bottom-toolbar]");
    await expect(
      modeSwitch.locator('button[aria-label="Interact"]'),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      modeSwitch.locator('button[aria-label="Design"]'),
    ).toHaveAttribute("aria-pressed", "false");
    await expect(
      modeSwitch.locator('button[aria-label="Design"]'),
    ).toBeEnabled();
    await expect(
      page.locator(`[data-screen-shell][data-frame-id="${screenBId}"]`),
    ).toHaveAttribute("data-screen-interact-mode", "false");
    // Entering Interact loads a new document, so the Edit frame must be gone
    // and the one frame left must be the live Screen A document.
    const screenAIframeSelector = `iframe[data-screen-iframe-id="${screenAId}"]`;
    await expect(page.locator(screenAIframeSelector)).toHaveCount(1);
    await expect(page.locator(screenAIframeSelector)).toBeVisible();

    const activeFrame = page.frameLocator(screenAIframeSelector);
    await expect(activeFrame.locator("body")).toContainText("Screen A source");
    // The recolour is a same-spot conflict with the upload's root fill, which
    // the client's merge of a rejected save cannot resolve.
    const markerHtml = initialHtml
      .replace("Screen A source", marker)
      .replace("background-color:#253b50", "background-color:#2e4a62");
    expect(markerHtml).not.toBe(initialHtml);
    expect(markerHtml).toContain("#2e4a62");

    hideRemoteCollabEvents = true;
    holdBrowserReads = true;
    const externalResult = await postAction(page, "update-file", {
      id: screenAId,
      content: markerHtml,
      syncCollab: true,
    });
    timeline.push({
      ms: Date.now() - timelineStart,
      event: "external-active-update-result",
      versionHash: externalResult?.versionHash ?? null,
      skippedStaleMirror: externalResult?.skippedStaleMirror ?? false,
    });
    const collabSourceBeforeRelease = await readCollabContent(page, screenAId);
    expect(collabSourceBeforeRelease).toContain(marker);
    expect(collabSourceBeforeRelease).toContain("#2e4a62");
    timeline.push({
      ms: Date.now() - timelineStart,
      event: "server-collab-source-before-upload-release",
      hasMarker: collabSourceBeforeRelease.includes(marker),
      hasUploadUrl: /qa-import-assets/.test(collabSourceBeforeRelease),
    });
    const screenAHtmlBeforeRelease = await readScreenHtml(
      page,
      designId,
      screenAId,
    );
    expect(screenAHtmlBeforeRelease).toContain(marker);
    expect(screenAHtmlBeforeRelease).toContain("#2e4a62");
    await expect(activeFrame.locator("body")).not.toContainText(marker);

    const uploadResponsePromise = page.waitForResponse(
      (response) => {
        if (!response.url().includes("/_agent-native/actions/upload-image")) {
          return false;
        }
        return response.status() === 200;
      },
      { timeout: 45_000 },
    );
    const fileUpdateResponsePromise = page.waitForResponse(
      (response) => {
        if (!response.url().includes("/_agent-native/actions/update-file")) {
          return false;
        }
        try {
          const body = response.request().postDataJSON() as Record<
            string,
            unknown
          >;
          return (
            body.id === screenAId &&
            /qa-import-assets/.test(String(body.content ?? ""))
          );
        } catch {
          return false;
        }
      },
      { timeout: 45_000 },
    );
    releaseUpload();
    const uploadResponse = await uploadResponsePromise;
    await uploadDone;
    const uploadResponseBody = await uploadResponse.text();
    const uploadResult = JSON.parse(uploadResponseBody) as { url?: string };
    expect(uploadResult.url).toMatch(/^\/api\/qa-import-assets\//);

    const fileUpdateResponse = await fileUpdateResponsePromise;
    const requestBody = fileUpdateResponse.request().postDataJSON() as Record<
      string,
      unknown
    >;
    const fileUpdateBody = JSON.parse(await fileUpdateResponse.text()) as {
      skippedStaleMirror?: boolean;
    };
    timeline.push({
      ms: Date.now() - timelineStart,
      event: "active-upload-update-file-result",
      status: fileUpdateResponse.status(),
      syncCollab: requestBody.syncCollab ?? null,
      expectedVersionHash: requestBody.expectedVersionHash ?? null,
      hasMarker: String(requestBody.content ?? "").includes(marker),
      skippedStaleMirror: fileUpdateBody.skippedStaleMirror ?? false,
      filteredCollabEvents,
    });
    console.log(
      "screen-image-upload-active-collab-timeline",
      JSON.stringify(timeline),
    );
    expect(requestBody.syncCollab, JSON.stringify(timeline)).toBe(false);
    expect(fileUpdateResponse.status(), JSON.stringify(timeline)).toBe(409);
    expect(fileUpdateBody.skippedStaleMirror).not.toBe(true);
    // oracle-change: Base UI toasts also announce their title in a hidden alert, so the visible toast is read from the Notifications region.
    await expect(
      page
        .getByRole("region", { name: /^Notifications/ })
        .getByText(
          "This page changed elsewhere. Your last edit was not saved.",
          { exact: true },
        ),
    ).toBeVisible();

    releaseBrowserReads();
    holdBrowserReads = false;
    hideRemoteCollabEvents = false;
    await expect
      .poll(async () => readScreenHtml(page, designId, screenAId))
      .toContain(marker);
    await expect
      .poll(async () => readScreenHtml(page, designId, screenAId))
      .toContain("#2e4a62");
    await expect
      .poll(async () => readScreenHtml(page, designId, screenAId))
      .not.toContain(uploadResult.url!);
    await expect
      .poll(async () => readCollabContent(page, screenAId))
      .toContain(marker);
    await expect
      .poll(async () => readCollabContent(page, screenAId))
      .toContain("#2e4a62");
    await expect
      .poll(async () => readCollabContent(page, screenAId))
      .not.toContain(uploadResult.url!);
    await expect(activeFrame.locator("body")).toContainText(marker);
    await expect
      .poll(() =>
        activeFrame
          .locator("body")
          .evaluate((body) => getComputedStyle(body).backgroundColor),
      )
      .toBe("rgb(46, 74, 98)");
    await expect
      .poll(() =>
        activeFrame
          .locator("body")
          .evaluate((body) => getComputedStyle(body).backgroundImage),
      )
      .not.toContain(uploadResult.url!);
    const collabSourceBeforeReload = await readCollabContent(page, screenAId);
    const sourceBeforeReload = await readScreenHtml(page, designId, screenAId);
    expect(collabSourceBeforeReload).toContain(marker);
    expect(collabSourceBeforeReload).not.toContain(uploadResult.url!);
    expect(collabSourceBeforeReload).toContain("#2e4a62");
    expect(sourceBeforeReload).toContain(marker);
    expect(sourceBeforeReload).not.toContain(uploadResult.url!);
    expect(sourceBeforeReload).toContain("#2e4a62");
    timeline.push({
      ms: Date.now() - timelineStart,
      event: "active-source-and-preview-recovered-before-reload",
      persistedHasMarker: sourceBeforeReload.includes(marker),
      persistedHasUpload: sourceBeforeReload.includes(uploadResult.url!),
      collabHasMarker: collabSourceBeforeReload.includes(marker),
      collabHasUpload: collabSourceBeforeReload.includes(uploadResult.url!),
      previewHasMarker: await activeFrame
        .locator("body")
        .evaluate(
          (body, expectedMarker) =>
            body.textContent?.includes(expectedMarker) ?? false,
          marker,
        ),
      persistedHasRecolor: sourceBeforeReload.includes("#2e4a62"),
      previewBackgroundImage: await activeFrame
        .locator("body")
        .evaluate((body) => getComputedStyle(body).backgroundImage),
    });
    console.log(
      "screen-image-upload-active-collab-before-reload",
      JSON.stringify(timeline),
    );
    reloaded = true;
    await page.reload();
    await expect
      .poll(async () => readScreenHtml(page, designId, screenAId))
      .toContain(marker);
    const persistedHtml = await readScreenHtml(page, designId, screenAId);
    expect(persistedHtml).toContain(marker);
    expect(persistedHtml).toContain("#2e4a62");
    expect(persistedHtml).not.toContain(uploadResult.url!);
    const reloadedFrame = page.frameLocator(
      `iframe[data-screen-iframe-id="${screenAId}"]`,
    );
    await expect(reloadedFrame.locator("body")).toContainText(marker);
    const collabSourceAfterReload = await readCollabContent(page, screenAId);
    expect(collabSourceAfterReload).toContain(marker);
    expect(collabSourceAfterReload).not.toContain(uploadResult.url!);
    expect(collabSourceAfterReload).toContain("#2e4a62");
    console.log(
      "screen-image-upload-active-collab-after-reload",
      JSON.stringify({
        persistedHasMarker: persistedHtml.includes(marker),
        persistedHasUpload: persistedHtml.includes(uploadResult.url!),
        previewText: await reloadedFrame.locator("body").innerText(),
      }),
    );
    await app.settled();
    expect(
      timeline.filter(
        (event) =>
          event.event === "browser-update-file-request" &&
          event.afterReload &&
          event.hasUploadUrl,
      ),
      "the save the conflict toast called not saved is never re-sent",
    ).toEqual([]);
  } finally {
    releaseUpload?.();
    releaseBrowserReads?.();
    await Promise.race([
      uploadDone,
      new Promise<void>((resolve) => setTimeout(resolve, 5_000)),
    ]);
    // A held get-design handler can still be fulfilling when its route is
    // removed; that handler's late error must not hide the real failure.
    await page.unrouteAll({ behavior: "ignoreErrors" });
    console.log(
      "screen-image-upload-active-collab-final-timeline",
      JSON.stringify(timeline),
    );
  }
});

test("accepted Screen-root image upload persists and renders its source", async ({
  app,
  page,
}) => {
  test.setTimeout(120_000);
  const { designId, screenAId, screenBId } = await createTwoScreenDesign(app);
  const screenBHtmlBefore = await readScreenHtml(page, designId, screenBId);
  let releaseUpload!: () => void;
  let markUploadStarted!: () => void;
  let markUploadCompleted!: () => void;
  let releaseSourceSave!: () => void;
  let markSourceSaveStarted!: () => void;
  let markSourceSaveCompleted!: () => void;
  let sourceSaveRequestBody: Record<string, unknown> | undefined;
  const uploadGate = new Promise<void>((resolve) => {
    releaseUpload = resolve;
  });
  const uploadStarted = new Promise<void>((resolve) => {
    markUploadStarted = resolve;
  });
  const uploadCompleted = new Promise<void>((resolve) => {
    markUploadCompleted = resolve;
  });
  const sourceSaveGate = new Promise<void>((resolve) => {
    releaseSourceSave = resolve;
  });
  const sourceSaveStarted = new Promise<void>((resolve) => {
    markSourceSaveStarted = resolve;
  });
  const sourceSaveCompleted = new Promise<void>((resolve) => {
    markSourceSaveCompleted = resolve;
  });
  const uploadRoute = "**/_agent-native/actions/upload-image";
  const sourceUpdateRoute = "**/_agent-native/actions/update-file";
  let uploadRouteError: string | undefined;

  try {
    const initialScreenAHtml = await readScreenHtml(page, designId, screenAId);
    await postAction(page, "update-file", {
      id: screenAId,
      content: initialScreenAHtml,
      syncCollab: true,
    });
    const collabStateResponse = page.waitForResponse(
      (response) =>
        response.url().includes(`/_agent-native/collab/${screenAId}/state`),
      { timeout: 20_000 },
    );
    await app.open(designId);
    expect((await collabStateResponse).status()).toBe(200);

    await page.route(sourceUpdateRoute, async (route) => {
      let body: Record<string, unknown> = {};
      try {
        body = route.request().postDataJSON() as Record<string, unknown>;
      } catch {
        await route.continue();
        return;
      }
      if (
        body.id !== screenAId ||
        !/qa-import-assets/.test(String(body.content ?? ""))
      ) {
        await route.continue();
        return;
      }
      sourceSaveRequestBody = body;
      markSourceSaveStarted();
      try {
        await waitForGate(
          sourceSaveGate,
          "accepted Screen-root source save release",
        );
        await route.continue();
      } finally {
        markSourceSaveCompleted();
      }
    });

    await page.route(uploadRoute, async (route) => {
      try {
        markUploadStarted();
        await waitForGate(uploadGate, "accepted upload response release");
        await route.continue();
      } catch (error) {
        uploadRouteError =
          error instanceof Error ? error.message : String(error);
        throw error;
      } finally {
        markUploadCompleted();
      }
    });

    const layers = page.getByRole("tree", { name: "Layers" });
    const screenARow = layers
      .locator('[role="treeitem"][aria-level="1"]')
      .filter({ hasText: "Screen A" });
    await screenARow.click();
    await expect(screenARow).toHaveAttribute("aria-selected", "true");
    const fill = page
      .locator("section")
      .filter({
        has: page.getByRole("heading", { name: "Fill", exact: true }),
      })
      .first();
    await fill.getByRole("button", { name: "Open color picker" }).click();
    await page
      .getByRole("dialog", { name: "Color picker" })
      .getByRole("button", { name: "Image", exact: true })
      .click();
    await page.getByRole("button", { name: "Choose image…" }).click();

    const uploadResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes("/_agent-native/actions/upload-image"),
      { timeout: 45_000 },
    );
    await page
      .locator('input[type="file"][accept="image/*"]')
      .setInputFiles(IMAGE_FIXTURE);
    await uploadStarted;
    expect(
      await readBodyFill(page, await readScreenHtml(page, designId, screenAId)),
    ).toMatchObject({ backgroundImage: "" });

    // oracle-change: the image pane has no Image URL textbox any more, so the open picker is identified by its Choose image button
    const imagePicker = page.getByRole("dialog").filter({
      has: page.getByRole("button", { name: "Choose image…" }),
    });
    await expect(imagePicker).toBeVisible();
    // oracle-change: the Layers heading is now a collapse toggle, so clicking it would hide the tree; Escape closes the picker without touching the Layers tree.
    await page.keyboard.press("Escape");
    await expect(imagePicker).toBeHidden();
    const screenAShell = page.locator(
      `[data-screen-shell][data-frame-id="${screenAId}"]`,
    );
    await screenAShell.locator("[data-frame-title]").first().dblclick();
    await page
      .locator('[data-design-bottom-toolbar] button[aria-label="Interact"]')
      .click();
    await expect(screenAShell).toHaveAttribute(
      "data-screen-interact-mode",
      "true",
    );
    const screenAIframeSelector = `iframe[data-screen-iframe-id="${screenAId}"]`;
    const activeFrame = page.frameLocator(screenAIframeSelector);
    await expect(activeFrame.locator("body")).toContainText("Screen A source");

    const sourceUpdateResponsePromise = page.waitForResponse(
      (response) => {
        if (!response.url().includes("/_agent-native/actions/update-file")) {
          return false;
        }
        try {
          const request = response.request().postDataJSON() as Record<
            string,
            unknown
          >;
          return (
            request.id === screenAId &&
            /qa-import-assets/.test(String(request.content ?? ""))
          );
        } catch {
          return false;
        }
      },
      { timeout: 45_000 },
    );
    releaseUpload();

    const uploadResponse = await uploadResponsePromise;
    const uploadResponseBody = await uploadResponse.text();
    expect(uploadResponse.status(), uploadResponseBody).toBe(200);
    const uploadResult = JSON.parse(uploadResponseBody) as { url?: string };
    expect(uploadResult.url).toMatch(/^\/api\/qa-import-assets\//);
    await uploadCompleted;
    expect(uploadRouteError).toBeUndefined();
    await sourceSaveStarted;
    expect(sourceSaveRequestBody).toBeDefined();
    expect(String(sourceSaveRequestBody?.content)).toContain(uploadResult.url!);
    expect(await readScreenHtml(page, designId, screenAId)).not.toContain(
      uploadResult.url!,
    );
    expect(await readCollabContent(page, screenAId)).not.toContain(
      uploadResult.url!,
    );
    await expect
      .poll(() =>
        activeFrame
          .locator("body")
          .evaluate((body) => getComputedStyle(body).backgroundImage),
      )
      .not.toContain(uploadResult.url!);
    releaseSourceSave();

    const sourceUpdateResponse = await sourceUpdateResponsePromise;
    const sourceUpdateRequest = sourceUpdateResponse
      .request()
      .postDataJSON() as Record<string, unknown>;
    expect(sourceUpdateResponse.status()).toBe(200);
    expect(sourceUpdateRequest.syncCollab).toBe(false);
    expect(String(sourceUpdateRequest.content)).toContain(uploadResult.url!);
    await expect
      .poll(async () => readScreenHtml(page, designId, screenAId))
      .toContain(uploadResult.url!);
    await expect
      .poll(async () => readCollabContent(page, screenAId))
      .toContain(uploadResult.url!);
    await expect
      .poll(() =>
        activeFrame
          .locator("body")
          .evaluate((body) => getComputedStyle(body).backgroundImage),
      )
      .toContain(uploadResult.url!);
    expect(await readScreenHtml(page, designId, screenBId)).toBe(
      screenBHtmlBefore,
    );

    await page.reload();
    await expect(
      page.getByRole("button", { name: "Move", exact: true }),
    ).toBeVisible();
    await app.zoomToFit();
    await expect
      .poll(async () => readScreenHtml(page, designId, screenAId))
      .toContain(uploadResult.url!);
    const reloadedScreenARow = page
      .getByRole("tree", { name: "Layers" })
      .locator('[role="treeitem"][aria-level="1"]')
      .filter({ hasText: "Screen A" });
    await reloadedScreenARow.click();
    await expect(reloadedScreenARow).toHaveAttribute("aria-selected", "true");
    const reloadedScreenAShell = page.locator(
      `[data-screen-shell][data-frame-id="${screenAId}"]`,
    );
    const reloadedScreenTitle = reloadedScreenAShell
      .locator("[data-frame-title]")
      .first();
    await expect(reloadedScreenTitle).toBeVisible({ timeout: 30_000 });
    await reloadedScreenTitle.dblclick();
    await page
      .locator('[data-design-bottom-toolbar] button[aria-label="Interact"]')
      .click();
    const reloadedFrame = page.frameLocator(screenAIframeSelector);
    await expect
      .poll(() =>
        reloadedFrame
          .locator("body")
          .evaluate((body) => getComputedStyle(body).backgroundImage),
      )
      .toContain(uploadResult.url!);
    expect(await readScreenHtml(page, designId, screenBId)).toBe(
      screenBHtmlBefore,
    );
  } finally {
    releaseUpload();
    releaseSourceSave();
    await Promise.race([
      uploadCompleted,
      new Promise<void>((resolve) => setTimeout(resolve, 5_000)),
    ]);
    await Promise.race([
      sourceSaveCompleted,
      new Promise<void>((resolve) => setTimeout(resolve, 5_000)),
    ]);
    await page.unroute(uploadRoute).catch(() => {});
    await page.unroute(sourceUpdateRoute).catch(() => {});
  }
});
