// history preview flow. Runs against the live local sample app (own server,
// AUTH_DISABLED + pglite memory DB) on port 8256. Synthetic data only.
import { expect, test, type Page } from "@playwright/test";

const SEARCH_INPUT = "#mail-workspace-search-input";

/**
 * Test-only synthetic onboarding adapter. The sample app persists onboarding in
 * the memory DB; this suppresses the welcome dialog so the live search surface
 * can be exercised. Every other action stays live.
 */
async function suppressOnboarding(page: Page) {
  await page.route("**/_agent-native/actions/**", async (route) => {
    const action = new URL(route.request().url()).pathname.split("/").pop();
    if (action === "get-mail-onboarding-state") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ state: { status: "complete" } }),
      });
    }
    if (action === "get-actions-batch") {
      const response = await route.fetch();
      const json = (await response.json().catch(() => null)) as {
        results?: Array<Record<string, unknown>>;
      } | null;
      let payload: { requests?: Array<{ action?: string }> } = {};
      try {
        payload = route.request().postDataJSON() as typeof payload;
      } catch {
        payload = {};
      }
      if (Array.isArray(payload.requests) && Array.isArray(json?.results)) {
        json.results = json.results.map((result, index) => {
          if (
            payload.requests?.[index]?.action === "get-mail-onboarding-state"
          ) {
            return {
              ...result,
              status: 200,
              body: { state: { status: "complete" } },
            };
          }
          return result;
        });
      }
      return route.fulfill({ response, json });
    }
    return route.continue();
  });
}

async function openApp(page: Page) {
  await page.goto("/home?sample=1", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".mail-workspace-main")).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.locator(".mail-row-shell").first()).toBeVisible({
    timeout: 60_000,
  });
}

async function openSearch(page: Page) {
  const input = page.locator(SEARCH_INPUT);
  if (!(await input.isVisible().catch(() => false))) {
    await page.getByRole("button", { name: /Search this .*split/i }).click();
  }
  await input.click();
  await expect(input).toBeFocused();
  return input;
}

/** Normal search usage: search, open a result, which records the history query. */
async function seedHistory(page: Page, query: string) {
  const input = await openSearch(page);
  await input.fill(query);
  await input.press("Enter");
  const row = page.locator(".mail-row-shell").first();
  await expect(row).toBeVisible({ timeout: 20_000 });
  const historySaved = page.waitForResponse((response) => {
    const request = response.request();
    if (
      request.method() !== "PATCH" ||
      !request.url().includes("/application-state/mail-search-history:")
    )
      return false;
    try {
      return request.postDataJSON()?.next?.queries?.[0] === query;
    } catch {
      return false;
    }
  });
  await row.click();
  const savedResponse = await historySaved;
  expect(savedResponse.status()).toBe(200);
  expect((await savedResponse.json()).changed).toBe(true);
  await expect(page.locator(".mail-workspace-main")).toBeVisible({
    timeout: 20_000,
  });
  // Opening a result records the history. Return to the list so the search
  // toolbar is available again; the history is server-persisted.
  await openApp(page);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1728, height: 944 });
  await suppressOnboarding(page);
  await openApp(page);
});

test("unsupported shared operator is not offered while supported operators remain", async ({
  page,
}) => {
  const input = await openSearch(page);
  await input.fill("is:sh");
  await expect(page.locator(".mail-search-suggestion-row")).toHaveCount(0);

  await input.fill("is:r");
  await expect(page.locator(".mail-search-suggestion-row")).toContainText(
    "is:read",
  );

  await input.fill("from");
  await expect(page.locator(".mail-search-suggestion-row")).toContainText(
    "from:",
  );
});

test("keyboard history preview shows the query in the real input, keeps the list stable, and only commits on Enter", async ({
  page,
}) => {
  await seedHistory(page, "project");
  const input = await openSearch(page);
  await input.fill("");
  await expect(input).toHaveValue("");

  const rows = page.locator(".mail-search-suggestion-row");
  await expect(rows.first()).toHaveText("project");
  const historyCount = await rows.count();
  expect(historyCount).toBeGreaterThanOrEqual(1);

  await input.press("ArrowDown");
  // Source-correct: the actual input value shows the highlighted history query.
  await expect(input).toHaveValue("project");
  // The list and its selection stay stable.
  await expect(rows).toHaveCount(historyCount);
  await expect(rows.first()).toHaveAttribute("aria-selected", "true");

  // No commit/navigation until Enter.
  await expect(page).toHaveURL(/search=1/);

  await input.press("Enter");
  await expect(input).toHaveValue("project");
  await expect(page).toHaveURL(/project|search=1/, { timeout: 15_000 });
});

test("Escape restores the source-correct draft and pointer hover does not replace it", async ({
  page,
}) => {
  await seedHistory(page, "project");
  const input = await openSearch(page);
  await input.fill("");
  await expect(input).toHaveValue("");

  // Pointer hover alone must not replace the draft.
  const row = page.locator(".mail-search-suggestion-row").first();
  await expect(row).toBeVisible({ timeout: 20_000 });
  await row.hover();
  await expect(input).toHaveValue("");

  // Move the pointer away so the keyboard navigation starts from no selection.
  await page.mouse.move(10, 10);

  // Keyboard preview, then Escape restores the empty draft.
  await input.click();
  await input.press("ArrowDown");
  await expect(input).toHaveValue("project");
  await input.press("Escape");
  await expect(input).not.toBeVisible();
  const reopened = await openSearch(page);
  await expect(reopened).toHaveValue("");
});

test("typing after a preview commits the typed value", async ({ page }) => {
  await seedHistory(page, "project");
  const input = await openSearch(page);
  await input.fill("");
  await expect(page.locator(".mail-search-suggestion-row").first()).toBeVisible(
    { timeout: 20_000 },
  );
  await input.press("ArrowDown");
  await expect(input).toHaveValue("project");

  await input.press("End");
  await input.pressSequentially(" notes");
  await expect(input).toHaveValue("project notes");
});

test("search 503 retains the query and retries the same intended query", async ({
  page,
}) => {
  // Seed a history entry first so we can prove it survives the reload.
  await seedHistory(page, "project");

  let attempts = 0;
  const failedQueries: string[] = [];
  const shouldFail = (route: import("@playwright/test").Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const action = url.pathname.split("/").pop() ?? "";
    if (request.method() === "GET") {
      const query = String(url.searchParams.get("searchQuery") ?? "");
      if (action === "list-inbox-threads" && query.includes("studio")) {
        failedQueries.push(query);
        return true;
      }
      return false;
    }
    if (request.method() !== "POST") return false;
    let body: unknown;
    try {
      body = JSON.parse(request.postData() ?? "null");
    } catch {
      return false;
    }
    if (action === "get-actions-batch") {
      const requests = (
        body as { requests?: Array<{ action?: string; query?: string }> }
      )?.requests;
      const match = requests?.find(
        (entry) =>
          entry.action === "list-inbox-threads" &&
          String(entry.query ?? "").includes("studio"),
      );
      if (match) failedQueries.push(String(match.query ?? ""));
      return Boolean(match);
    }
    if (action === "list-inbox-threads") {
      const params = body as Record<string, unknown>;
      const query = String(params.searchQuery ?? "");
      if (query.includes("studio")) {
        failedQueries.push(query);
        return true;
      }
    }
    return false;
  };
  await page.route("**/_agent-native/actions/**", async (route) => {
    if (!shouldFail(route)) return route.fallback();
    attempts += 1;
    if (attempts === 1) {
      return route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "Service Unavailable" }),
      });
    }
    return route.fallback();
  });

  const input = await openSearch(page);
  await input.fill("studio");
  await input.press("Enter");

  // The intended query is retained while the request fails and retries.
  await expect(input).toHaveValue("studio");

  // The client retries the same intended query and succeeds.
  await expect
    .poll(() => attempts, { timeout: 20_000 })
    .toBeGreaterThanOrEqual(2);
  expect(failedQueries.length).toBeGreaterThanOrEqual(2);
  expect(new Set(failedQueries)).toEqual(new Set(["studio"]));

  // Results load after the retry, which proves the busy state released.
  await expect(page.locator(".mail-row-shell").first()).toBeVisible({
    timeout: 20_000,
  });

  // A reload keeps the server-persisted history.
  await openApp(page);
  const reopened = await openSearch(page);
  await expect(reopened).toHaveValue("");
  const rows = page.locator(".mail-search-suggestion-row");
  await expect(rows.first()).toBeVisible({ timeout: 20_000 });
  await expect(rows.filter({ hasText: "project" }).first()).toBeVisible({
    timeout: 20_000,
  });
});

test("400px narrow view fits the no-results status", async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 800 });
  const input = await openSearch(page);
  await input.fill("zzzznonexistent");
  await input.press("Enter");

  const status = page.locator(".mail-search-status");
  await expect(status).toBeVisible({ timeout: 20_000 });
  await expect(status).toHaveText(/No conversations found/i);
  const box = await status.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeLessThanOrEqual(400);
  expect(box!.x).toBeGreaterThanOrEqual(0);
});

test("composing Enter and Escape leave a history preview and route untouched", async ({
  page,
}) => {
  await seedHistory(page, "project");
  const input = await openSearch(page);
  await input.fill("");
  await expect(
    page.locator(".mail-search-suggestion-row").first(),
  ).toBeVisible();
  await input.press("ArrowDown");
  const preview = await input.inputValue();
  expect(preview.length).toBeGreaterThan(0);
  const url = page.url();
  for (const key of ["Enter", "Escape"]) {
    const prevented = await input.evaluate((element, key) => {
      const event = new KeyboardEvent("keydown", {
        key,
        isComposing: true,
        bubbles: true,
        cancelable: true,
      });
      element.dispatchEvent(event);
      return event.defaultPrevented;
    }, key);
    expect(prevented).toBe(false);
    await expect(input).toHaveValue(preview);
    await expect(page).toHaveURL(url);
  }
});

test("Enter accepts the hovered history row after a different keyboard preview", async ({
  page,
}) => {
  await seedHistory(page, "project");
  await seedHistory(page, "studio");
  const input = await openSearch(page);
  await input.fill("");
  const rows = page.locator(".mail-search-suggestion-row");
  await expect.poll(() => rows.count()).toBeGreaterThanOrEqual(2);
  await page.mouse.move(10, 10);
  await input.press("ArrowDown");
  const preview = await input.inputValue();
  const second = rows.nth(1);
  const accepted = (await second.innerText()).trim();
  expect(accepted).not.toBe(preview);
  await second.hover();
  await expect(input).toHaveValue(preview);
  await expect(second).toHaveAttribute("aria-selected", "true");
  await input.press("Enter");
  await expect(input).toHaveValue(accepted);
});

test("Escape exits search mode from its history list", async ({ page }) => {
  await seedHistory(page, "project");
  const input = await openSearch(page);
  await input.fill("");
  await expect(
    page.locator(".mail-search-suggestion-row").first(),
  ).toBeVisible();
  await input.press("ArrowDown");
  await input.press("Escape");
  await expect(input).not.toBeVisible();
});
