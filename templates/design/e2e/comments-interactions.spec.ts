import { type Page } from "@playwright/test";

import { E2E_MENTION_EMAIL } from "./global-setup";
import { appPath } from "./helpers";
import { expect, test } from "./rails";

test.use({ viewport: { width: 1440, height: 1000 } });

const COMMENT_SCREEN = `<!doctype html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:40px;font-family:system-ui;background:#ffffff">
  <section data-agent-native-node-id="card" data-agent-native-layer-name="Card" style="width:480px;padding:24px;background:#eef2f7">
    <div data-agent-native-node-id="row" data-agent-native-layer-name="Row" style="display:flex;gap:12px">
      <button data-agent-native-node-id="deep-button" data-agent-native-layer-name="Deep button" style="width:200px;height:48px">Deep Layer Button</button>
    </div>
  </section>
</body></html>`;

type SavedComment = {
  id: string;
  threadId: string;
  parentCommentId: string | null;
  status: string;
  body: string;
  anchor: {
    nodeId: string;
    screenId?: string;
    screenPoint?: { xPct: number; yPct: number };
    relativePoint?: { xPct: number; yPct: number };
    point: { xPct: number; yPct: number };
  } | null;
};

/** The thread as saved, read with the same query the comments panel uses. */
async function savedComments(page: Page, query: string) {
  const response = await page.request.get(
    appPath(`/_agent-native/actions/list-review-comments?${query}`),
  );
  expect(response.ok(), `list-review-comments ${response.status()}`).toBe(true);
  return ((await response.json()) as { comments: SavedComment[] }).comments;
}

function threadPopover(page: Page) {
  return page
    .locator("[data-review-popover]")
    .filter({ hasText: "Browser comment check @alice+e2e" })
    .last();
}

async function openThreadsPanel(page: Page): Promise<void> {
  const commentsToggle = page.locator("[data-design-comments-toggle]");
  if ((await commentsToggle.getAttribute("aria-expanded")) !== "true") {
    await commentsToggle.click();
  }
  await expect(page.locator("[data-review-comments-panel]")).toBeVisible();
}

// oracle-change: Comments is a top-bar widget, so the Pin tool arms pinning and leaves Threads closed.
test("the Pin comment tool arms pinning without opening the Threads panel", async ({
  app,
}) => {
  const page = app.page;
  await app.open(await app.seed(COMMENT_SCREEN));
  await expect(page.locator("[data-review-comments-panel]")).toHaveCount(0);

  const comment = page.locator(
    '[data-design-bottom-toolbar] button[aria-label="Comment"]',
  );
  await comment.click();

  await expect(comment).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-review-comments-panel]")).toHaveCount(0);
});

test("comments toolbar opens an anchored composer", async ({ app }) => {
  const page = app.page;
  const id = await app.seed(COMMENT_SCREEN);
  let listQuery = "";
  page.on("request", (request) => {
    if (
      !request.url().includes("/get-actions-batch") ||
      request.method() !== "POST"
    )
      return;
    const entry = (
      request.postDataJSON() as {
        requests: { action: string; query: string }[];
      }
    ).requests.find((candidate) => candidate.action === "list-review-comments");
    if (entry) listQuery = entry.query;
  });
  await app.open(id);
  await app.zoomToFit();

  await openThreadsPanel(page);
  // oracle-change: the panel's filter button is named "Filter comments" now; the bare "Filter" name also matches another control.
  await expect(
    page
      .locator("[data-review-comments-panel]")
      .getByRole("button", { name: "Filter comments" }),
  ).toBeVisible();
  await page
    .locator('[data-design-bottom-toolbar] button[aria-label="Comment"]')
    .click();
  const target = await app.designRect("deep-button");
  const click = await app.pagePoint(
    target.x + target.width * 0.9,
    target.y + target.height / 2,
  );
  await page.mouse.click(click.x, click.y);

  const draftForm = page
    .locator('form:has([role="textbox"][aria-label="Leave feedback…"])')
    .first();
  const composer = draftForm.getByRole("textbox", {
    name: "Leave feedback…",
  });
  await expect(composer).toBeVisible();
  const commentButton = draftForm.getByRole("button", {
    name: "Comment",
    exact: true,
  });
  await expect(commentButton).toBeDisabled();
  await composer.fill("Browser comment check ");
  await composer.press("@");
  const mentionMenu = page.getByRole("listbox", { name: "Mention someone" });
  await expect(mentionMenu).toBeVisible();
  await expect(composer).toHaveText("Browser comment check @");
  await composer.pressSequentially("Ali");
  await expect(mentionMenu.getByRole("option").first()).toContainText(
    "alice+e2e",
  );
  await mentionMenu.getByRole("option").first().click();
  await expect(composer.locator("[data-review-mention-chip]")).toHaveText(
    "@alice+e2e",
  );

  const tools = (await draftForm
    .locator("[data-review-comment-tools]")
    .boundingBox())!;
  const emoji = (await draftForm
    .getByRole("button", { name: "Add emoji" })
    .boundingBox())!;
  const mention = (await draftForm
    .getByRole("button", { name: "Mention someone" })
    .boundingBox())!;
  const attach = (await draftForm
    .getByRole("button", { name: "Attach image" })
    .boundingBox())!;
  expect(emoji.x).toBeLessThan(mention.x);
  expect(mention.x).toBeLessThan(attach.x);
  expect(attach.x + attach.width).toBeLessThanOrEqual(tools.x + tools.width);
  await expect(
    draftForm.getByRole("button", { name: "Send to agent" }),
  ).toHaveCount(0);

  const createResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/actions/create-review-comment") &&
      response.request().method() === "POST",
  );
  await commentButton.click();
  const created = (await (await createResponse).json()) as SavedComment & {
    mentions: { label: string; email: string; id: string | null }[];
  };
  expect(created.body).toBe("Browser comment check @alice+e2e");
  expect(created.mentions).toEqual([
    { label: "alice+e2e", email: E2E_MENTION_EMAIL, id: null },
  ]);
  expect(created.anchor?.nodeId).toBe("deep-button");
  // oracle-change: an element-attached pin saves its screenId and the clicked point inside the element as relativePoint; no screenPoint.
  expect(created.anchor?.screenId).toBeTruthy();
  expect(created.anchor?.screenPoint).toBeUndefined();
  expect(created.anchor?.relativePoint).toMatchObject({
    xPct: expect.any(Number),
    yPct: expect.any(Number),
  });
  await expect(composer).toBeHidden();
  await expect
    .soft(page.locator("[data-review-pin]"), "one thread draws one pin")
    .toHaveCount(1);
  const pin = (await page.locator("[data-review-pin]").first().boundingBox())!;
  const pinCentre = { x: pin.x + pin.width / 2, y: pin.y + pin.height / 2 };
  expect
    .soft(
      Math.hypot(pinCentre.x - click.x, pinCentre.y - click.y),
      `pin centred at ${JSON.stringify(pinCentre)}, clicked at ${JSON.stringify(click)}`,
    )
    // oracle-change: the pin is placed at the click position, not on the element's corner.
    .toBeLessThanOrEqual(24);

  await page.reload({ waitUntil: "domcontentloaded" });
  await openThreadsPanel(page);
  await expect
    .soft(
      page.locator("[data-review-pin]"),
      "one thread draws one pin after reload",
    )
    .toHaveCount(1);
  await expect(
    page
      .locator("[data-review-comments-panel] [data-review-thread-row]")
      .filter({ hasText: "Browser comment check @alice+e2e" }),
  ).toBeVisible();
  await page.locator("[data-review-pin]").first().click();
  await expect(threadPopover(page)).toBeVisible();
  const replyInput = page.locator("[data-review-reply-input]:visible");
  await replyInput.fill("Browser comment reply");
  const replyResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/actions/reply-review-comment") &&
      response.request().method() === "POST",
  );
  await replyInput.press("Enter");
  const reply = (await (await replyResponse).json()) as SavedComment;
  await expect(
    threadPopover(page).getByText("Browser comment reply", { exact: true }),
  ).toBeVisible();

  await threadPopover(page)
    .getByRole("button", { name: "Resolve", exact: true })
    .click();
  await expect(threadPopover(page)).toBeHidden();
  await expect
    .poll(
      async () =>
        (await savedComments(page, listQuery)).find(
          (comment) => comment.id === created.id,
        )?.status,
    )
    .toBe("resolved");
  // oracle-change: resolved comments are hidden until "Show resolved comments" is on.
  await expect(page.locator("[data-review-pin]")).toHaveCount(0);
  await openThreadsPanel(page);
  await page
    .locator("[data-review-comments-panel]")
    .getByRole("button", { name: /filter/i })
    .click();
  await page
    .getByRole("menuitemcheckbox", { name: "Show resolved comments" })
    .click();
  await page.keyboard.press("Escape");
  await page.locator("[data-review-pin]").first().click();
  await threadPopover(page)
    .getByRole("button", { name: "Reopen", exact: true })
    .click();
  await expect(threadPopover(page)).toBeHidden();

  await expect
    .poll(async () =>
      (await savedComments(page, listQuery))
        .filter((comment) => comment.threadId === created.threadId)
        .map(({ id, parentCommentId, status, body, anchor }) => ({
          id,
          parentCommentId,
          status,
          body,
          nodeId: anchor?.nodeId ?? null,
        })),
    )
    .toEqual([
      {
        id: created.id,
        parentCommentId: null,
        status: "open",
        body: "Browser comment check @alice+e2e",
        nodeId: "deep-button",
      },
      {
        id: reply.id,
        parentCommentId: created.id,
        status: "open",
        body: "Browser comment reply",
        nodeId: "deep-button",
      },
    ]);
  await page.locator("[data-review-pin]").first().click();
  await expect(
    threadPopover(page).getByText("Browser comment reply", { exact: true }),
  ).toBeVisible();
  await expect(
    threadPopover(page).getByRole("button", { name: "Resolve", exact: true }),
  ).toBeVisible();
});

for (const { width, xPct, height } of [
  { width: 800, xPct: 2, height: 700 },
  { width: 1440, xPct: 98, height: 700 },
  { width: 1440, xPct: 98, height: 360 },
]) {
  test(`panel thread keeps the reply visible at the canvas edge at ${width}x${height}px`, async ({
    app,
  }, testInfo) => {
    const page = app.page;
    await page.setViewportSize({ width, height });
    const resourceId = await app.seed(COMMENT_SCREEN);
    const response = await page.request.post(
      appPath("/_agent-native/actions/create-review-comment"),
      {
        data: {
          resourceId,
          resourceType: "design",
          body: "Please check the spacing along this edge. ".repeat(120),
          anchor: { point: { xPct, yPct: 98 } },
        },
      },
    );
    expect(response.ok(), await response.text()).toBe(true);
    await app.open(resourceId);
    await openThreadsPanel(page);
    await page
      .locator("[data-review-thread-row]")
      .getByText(/Please check/)
      .first()
      .click();

    const card = page.locator(
      "[data-review-thread-card]:has([data-review-reply-input])",
    );
    await expect(page.locator("[data-design-comments-panel]")).toBeHidden();
    const reply = card.locator("[data-review-reply-input]");
    if (height === 700) {
      await reply.click({ trial: true });
      await expect(card).toBeInViewport({ ratio: 1 });
      await expect(reply).toBeInViewport({ ratio: 1 });
      await testInfo.attach("open-thread", {
        body: await page.screenshot(),
        contentType: "image/png",
      });
      const history = card.locator("[data-review-history]");
      await history.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });
      expect(
        await history.evaluate((element) => element.scrollTop),
      ).toBeGreaterThan(0);
      await expect(reply).toBeInViewport({ ratio: 1 });

      return;
    }
    await reply.fill("A longer reply draft.\n".repeat(20));
    const frame = card.locator("..");
    const submit = card.getByRole("button", { name: "Reply", exact: true });
    await submit.click({ trial: true });
    await expect(submit).toBeInViewport({ ratio: 1 });
    expect(
      await frame.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      ),
    ).not.toBe("rgba(0, 0, 0, 0)");
    expect(
      await card.evaluate(
        (element) => getComputedStyle(element).borderBottomWidth,
      ),
    ).toBe("0px");
  });
}
