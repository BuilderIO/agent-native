#!/usr/bin/env node
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";

const USAGE = `Times a large Content collection the way people use one: opening it, opening a
filtered and sorted table view, sorting and filtering from a column header,
loading more rows, and editing a cell. Each size gets its own seeded collection
(scripts/seed-perf-database.mjs, without row bodies), and every run starts from
the same saved views with personal view changes cleared.

  node scripts/bench-collections.mjs --base-url http://127.0.0.1:8080 \\
    --email perf-owner@example.local --password '...' \\
    [--sizes 1000,4000,10000] [--steps open,open-filtered,sort,filter,load-more,edit] \\
    [--runs 5] [--out .tmp/bench.json]

  node scripts/bench-collections.mjs --compare \\
    --main-url http://127.0.0.1:8081 --lane-url http://127.0.0.1:8082 \\
    --email ... --password ... [--blocks 4] [--runs-per-block 3]

Steps and what they time, from the gesture to the frame that shows the result:
  open           load the collection's plain table, until its first row is drawn
  open-filtered  load a saved view that hides Done rows and sorts by Rank,
                 until its first row is drawn
  sort           Effort's header menu, Sort, High → low, until the top rows are
                 the highest Effort
  filter         Waiting on's header menu, Filter, Filter not empty, until the top
                 rows all have a Waiting on value
  load-more      "Load more rows", five times, until the new rows are drawn
  edit           a row's Effort cell, a new number, Enter, until the cell shows it

A result counts only if it still shows after the settle wait (--settle-ms): a
table that draws rows and then replaces them with an error fails the run.

Sort, filter, load-more and edit also record feedback: the Event Timing duration
of the gesture, from input to the next paint.

Every step also records cpu: the page's main-thread CPU time over what it timed
(Chromium's ThreadTime), from a same-origin page to the first row for opens, and
from the gesture to the result otherwise. It has no budget. Wall-clock times
move with whatever else a shared machine runs, and CPU time moves much less, so
compare mode can see a smaller real change in it.

Budgets come from scripts/bench-collections.budgets.json (--budgets to use
another file). A single run passes when each budgeted metric's p50 meets its
budget at every size and no run failed. The last line is the verdict, and the
exit code follows it: BENCH PASS 0, BENCH FAIL 1, BENCH UNMEASURED 2.
UNMEASURED means the harness could not take a measurement (a control it drives
was missing before the timed gesture), not that the app was slow. A page that
stops responding or crashes fails the run instead.

Compare mode serves main and a lane side by side against one database, in
blocks ordered main, lane, lane, main (repeating), each block a fresh browser
context, so a machine that slows down or speeds up over the run moves both
sides alike. A metric is "worse" when a lane run is slower than a main run in
at least 85% of all pairings of the two sides' runs and the lane's p50 is at
least 15% above main's, "better" when the reverse holds, "broke" when the lane
fails runs main passed, and "fixed" the reverse. Two identical builds on a
shared cloud machine differed by up to 41% in p50 with overlapping runs, so a
smaller shift, or one the runs don't agree on, counts as the same.
COMPARE PASS exits 0 when nothing is worse or broke, COMPARE FAIL exits 1, and
COMPARE UNMEASURED exits 2.

--seed-only seeds and prepares the collections (with --base-url, or with
--main-url in compare mode) and exits, so a runner can wait for the server to
finish any work the new rows set off before it measures. A later run reuses the
seeded collections.

Judge a saved report again, with no browser or server, against the budgets
file (single reports) or the compare rule (compare reports):

  node scripts/bench-collections.mjs --judge .tmp/bench.json

Other options:
  --timeout-ms 20000   how long a step waits for its result before failing
  --settle-ms 1500     wait after a load before a gesture
  --viewport 1440x900  the browser viewport
  --headed             show the browser
  --title-prefix "Bench collection"  seeded collection titles end in the size`;

const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) {
  const arg = process.argv[i];
  if (!arg.startsWith("--")) continue;
  const next = process.argv[i + 1];
  if (next !== undefined && !next.startsWith("--")) {
    args.set(arg.slice(2), next);
    i += 1;
  } else {
    args.set(arg.slice(2), "true");
  }
}

if (args.has("help")) {
  console.log(USAGE);
  process.exit(0);
}

const ALL_STEPS = [
  "open",
  "open-filtered",
  "sort",
  "filter",
  "load-more",
  "edit",
];
const EXIT = { PASS: 0, FAIL: 1, UNMEASURED: 2 };
const LOAD_MORE_CLICKS = 5;
const NO_WAIT = { noWaitAfter: true };
const TOP_ROWS = 10;

function trimUrl(url) {
  return (url ?? "").replace(/\/+$/, "");
}

function positiveInteger(name, fallback) {
  const raw = args.get(name);
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`--${name} must be a positive integer, got "${raw}"`);
  }
  return value;
}

const judgePath = args.get("judge");
const judged = judgePath
  ? JSON.parse(readFileSync(resolve(judgePath), "utf8"))
  : null;
const compare = args.get("compare") === "true";
const baseUrl = trimUrl(args.get("base-url"));
const mainUrl = trimUrl(args.get("main-url"));
const laneUrl = trimUrl(args.get("lane-url"));
const email = args.get("email");
const password = args.get("password");
if (!judged) {
  if (compare && (!mainUrl || !laneUrl)) {
    throw new Error("--compare needs --main-url and --lane-url");
  }
  if (!compare && !baseUrl) throw new Error("--base-url is required");
  if (!email || !password) {
    throw new Error("--email and --password are required");
  }
}

const sizes = (
  judged ? judged.sizes.join(",") : (args.get("sizes") ?? "1000,4000,10000")
)
  .split(",")
  .map((raw) => {
    const value = Number(raw.trim());
    if (!Number.isInteger(value) || value < 1) {
      throw new Error(`--sizes takes positive integers, got "${raw}"`);
    }
    return value;
  });
const steps = (
  judged ? judged.steps.join(",") : (args.get("steps") ?? ALL_STEPS.join(","))
)
  .split(",")
  .map((step) => step.trim());
for (const step of steps) {
  if (!ALL_STEPS.includes(step)) {
    throw new Error(
      `Unknown step "${step}"; steps are ${ALL_STEPS.join(", ")}`,
    );
  }
}
const runs = positiveInteger("runs", 5);
const blockCount = positiveInteger("blocks", 4);
const runsPerBlock = positiveInteger("runs-per-block", 3);
const timeoutMs = positiveInteger("timeout-ms", 20000);
const settleMs = positiveInteger("settle-ms", 1500);
const headed = args.get("headed") === "true";
const titlePrefix = args.get("title-prefix") ?? "Bench collection";
const outPath = args.get("out");
const budgetsPath = resolve(
  args.get("budgets") ??
    resolve(import.meta.dirname, "bench-collections.budgets.json"),
);
const budgets = JSON.parse(readFileSync(budgetsPath, "utf8"));
const [viewportWidth, viewportHeight] = (args.get("viewport") ?? "1440x900")
  .split("x")
  .map(Number);
if (!viewportWidth || !viewportHeight) {
  throw new Error("--viewport must look like 1440x900");
}
if (compare && blockCount < 2) {
  throw new Error("--blocks must be at least 2 so main has two blocks");
}

const require = createRequire(
  resolve(import.meta.dirname, "../../../package.json"),
);
const { chromium } = require("@playwright/test");

async function signIn(url) {
  const post = (path, payload) =>
    fetch(`${url}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: url },
      body: JSON.stringify(payload),
      redirect: "manual",
    });
  let response = await post("/_agent-native/auth/login", { email, password });
  if (!response.ok) {
    await post("/_agent-native/auth/register", {
      email,
      password,
      name: email.split("@")[0],
      callbackURL: "/",
    });
    response = await post("/_agent-native/auth/login", { email, password });
  }
  if (!response.ok) {
    throw new Error(
      `Login to ${url} failed (${response.status}): ${await response.text()}`,
    );
  }
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .filter((cookie) => !cookie.startsWith("agent-native-first-run="))
    .join("; ");
}

function toPlaywrightCookies(url, header) {
  const { hostname, protocol } = new URL(url);
  return header
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const index = part.indexOf("=");
      return {
        name: part.slice(0, index),
        value: part.slice(index + 1),
        domain: hostname,
        path: "/",
        secure:
          protocol === "https:" ||
          part.startsWith("__Secure-") ||
          part.startsWith("__Host-"),
        httpOnly: false,
        sameSite: "Lax",
      };
    });
}

async function action(url, cookie, name, payload) {
  const response = await fetch(`${url}/_agent-native/actions/${name}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: url, cookie },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(
      `${name} failed (${response.status}): ${(await response.text()).slice(0, 400)}`,
    );
  }
  return response.json();
}

async function readAction(url, cookie, name, params) {
  const target = new URL(`${url}/_agent-native/actions/${name}`);
  for (const [key, value] of Object.entries(params)) {
    target.searchParams.set(
      key,
      typeof value === "string" ? value : JSON.stringify(value),
    );
  }
  const response = await fetch(target, { headers: { cookie, origin: url } });
  if (!response.ok) {
    throw new Error(
      `${name} failed (${response.status}): ${(await response.text()).slice(0, 400)}`,
    );
  }
  return response.json();
}

function seedCollection(url, size) {
  const seedScript = resolve(import.meta.dirname, "seed-perf-database.mjs");
  const child = spawn(
    process.execPath,
    [
      seedScript,
      "--base-url",
      url,
      "--email",
      email,
      "--password",
      password,
      "--rows",
      String(size),
      "--title",
      `${titlePrefix} ${size}`,
      "--skip-bodies",
    ],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  let stdout = "";
  child.stdout.on("data", (chunk) => {
    const text = chunk.toString();
    stdout += text;
    for (const line of text.split("\n")) {
      if (line.startsWith("[perf database]")) console.log(line);
    }
  });
  return new Promise((done, fail) => {
    child.on("error", fail);
    child.on("close", (code) => {
      if (code !== 0) {
        fail(new Error(`Seeding ${size} rows exited ${code}`));
        return;
      }
      const start = stdout.lastIndexOf("\n{");
      done(JSON.parse(stdout.slice(start + 1)));
    });
  });
}

function propertyIdNamed(properties, name) {
  const match = properties.find(
    (property) => property.definition.name === name,
  );
  if (!match)
    throw new Error(`The seeded collection has no "${name}" property`);
  return match.definition.id;
}

async function prepareCollection(url, cookie, size) {
  const seeded = await seedCollection(url, size);
  const { properties } = await readAction(url, cookie, "get-content-database", {
    databaseId: seeded.databaseId,
    limit: "0",
  });
  return {
    size,
    databaseId: seeded.databaseId,
    documentId: seeded.databaseDocumentId,
    rows: seeded.rows,
    propertyIds: {
      rank: propertyIdNamed(properties, "Rank"),
      status: propertyIdNamed(properties, "Status"),
      effort: propertyIdNamed(properties, "Effort"),
      waitingOn: propertyIdNamed(properties, "Waiting on"),
    },
  };
}

function benchViewConfig(collection) {
  const { rank, status } = collection.propertyIds;
  return {
    activeViewId: "all",
    views: [
      {
        id: "all",
        name: "All",
        type: "table",
        sorts: [],
        filters: [],
        filterMode: "and",
      },
      {
        id: "all-up",
        name: "All Up",
        type: "table",
        sorts: [{ key: rank, label: "Rank", direction: "asc" }],
        filters: [
          {
            key: status,
            label: "Status",
            operator: "does_not_equal",
            value: JSON.stringify(["done"]),
          },
        ],
        filterMode: "and",
        wrapCells: true,
      },
    ],
  };
}

async function resetViews(url, cookie, collection) {
  await action(url, cookie, "update-content-database-view", {
    databaseId: collection.databaseId,
    viewConfig: benchViewConfig(collection),
  });
  await action(url, cookie, "update-content-database-personal-view", {
    databaseId: collection.databaseId,
    overrides: null,
  });
}

function installProbe() {
  performance.setResourceTimingBufferSize(5000);
  const bench = {
    firstRowAt: null,
    armedAt: null,
    input: null,
    events: [],
    longTasks: [],
  };
  window.__bench = bench;
  for (const type of ["pointerdown", "keydown"]) {
    addEventListener(
      type,
      (event) => {
        if (bench.armedAt !== null && bench.input === null) {
          bench.input = { type, at: event.timeStamp };
        }
      },
      true,
    );
  }
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        bench.events.push({
          name: entry.name,
          startTime: entry.startTime,
          duration: entry.duration,
        });
      }
    }).observe({ type: "event", buffered: true, durationThreshold: 16 });
  } catch {
    bench.eventTimingUnsupported = true;
  }
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        bench.longTasks.push({
          startTime: entry.startTime,
          duration: entry.duration,
        });
      }
    }).observe({ type: "longtask", buffered: true });
  } catch {
    bench.longTasksUnsupported = true;
  }
  const observer = new MutationObserver(() => {
    if (!document.querySelector("[data-database-row-id]")) return;
    observer.disconnect();
    bench.firstRowAt = -1;
    requestAnimationFrame(() =>
      setTimeout(() => {
        bench.firstRowAt = performance.now();
      }, 0),
    );
  });
  observer.observe(document, { subtree: true, childList: true });
}

function pageState(selectors) {
  const rows = [...document.querySelectorAll("[data-database-row-id]")];
  const cellText = (row, column) =>
    row
      .querySelector(`[data-table-column="${CSS.escape(column)}"]`)
      ?.textContent.trim() ?? null;
  const messages = [
    ...document.querySelectorAll(
      "[data-sonner-toast], [role='alert'], p.text-destructive",
    ),
  ]
    .map((message) => message.textContent.trim())
    .filter(Boolean);
  return {
    rowsDrawn: rows.length,
    topRowIds: rows
      .slice(0, selectors.topRows)
      .map((row) => row.getAttribute("data-database-row-id")),
    topCells: selectors.column
      ? rows
          .slice(0, selectors.topRows)
          .map((row) => cellText(row, selectors.column))
      : [],
    loadMoreLabel:
      [...document.querySelectorAll("button")]
        .map((button) => button.textContent.trim())
        .find((text) => text.startsWith("Load more rows")) ?? null,
    messages,
    heapBytes: performance.memory?.usedJSHeapSize ?? null,
  };
}

function waitInPage({
  kind,
  column,
  topRows,
  value,
  rowId,
  before,
  timeout,
  once = false,
}) {
  const cell = (row, key) =>
    row
      .querySelector(`[data-table-column="${CSS.escape(key)}"]`)
      ?.textContent.trim() ?? "";
  const top = () =>
    [...document.querySelectorAll("[data-database-row-id]")].slice(0, topRows);
  const checks = {
    "top-equal": () => {
      const rows = top();
      return (
        rows.length > 0 && rows.every((row) => cell(row, column) === value)
      );
    },
    "top-not-empty": () => {
      const rows = top();
      return rows.length > 0 && rows.every((row) => cell(row, column) !== "");
    },
    "loaded-above": () => {
      const labels = [...document.querySelectorAll("button")].map((button) =>
        button.textContent.trim(),
      );
      const label = labels.find((text) => text.startsWith("Load more rows"));
      if (label === undefined) return !labels.includes("Loading...");
      const match = /\((\d+) of/.exec(label);
      return match !== null && Number(match[1]) > before;
    },
    "cell-equal": () => {
      const row = document.querySelector(
        `[data-database-row-id="${CSS.escape(rowId)}"]`,
      );
      return row !== null && cell(row, column) === value;
    },
  };
  const check = checks[kind];
  if (once) return { holds: check() };
  const started = performance.now();
  return new Promise((done) => {
    const tick = () => {
      if (check()) {
        requestAnimationFrame(() =>
          setTimeout(() => done({ doneAt: performance.now() }), 0),
        );
        return;
      }
      if (performance.now() - started > timeout) {
        done({ timedOut: true });
        return;
      }
      requestAnimationFrame(tick);
    };
    tick();
  });
}

function armInPage() {
  window.__bench.armedAt = performance.now();
  window.__bench.input = null;
}

function gestureInPage() {
  const bench = window.__bench;
  const input = bench.input;
  const armedAt = bench.armedAt;
  bench.armedAt = null;
  if (!input) return { input: null };
  const matching = bench.events.filter(
    (entry) =>
      entry.startTime >= input.at - 1 && entry.startTime <= input.at + 500,
  );
  const feedback = matching.length
    ? Math.max(...matching.map((entry) => entry.duration))
    : 16;
  const longTaskMs = bench.longTasks
    .filter((task) => task.startTime >= armedAt)
    .reduce((sum, task) => sum + task.duration, 0);
  return {
    input,
    feedback,
    feedbackBelowThreshold: matching.length === 0,
    longTaskMs: Math.round(longTaskMs),
  };
}

class HarnessError extends Error {}

class StallError extends Error {}

async function withDeadline(promise, ms, label) {
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(
      () =>
        reject(
          new StallError(
            `The page stopped responding for over ${ms} ms ${label}`,
          ),
        ),
      ms,
    );
  });
  try {
    return await Promise.race([promise, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

function stepDeadlineMs(step) {
  const gestures =
    step === "load-more" ? LOAD_MORE_CLICKS : step.startsWith("open") ? 0 : 1;
  return timeoutMs * 3 + settleMs * 2 + gestures * (timeoutMs + 6000) + 10000;
}

async function newContext(browser, url, cookie) {
  const context = await browser.newContext({
    viewport: { width: viewportWidth, height: viewportHeight },
  });
  context.setDefaultTimeout(timeoutMs);
  context.setDefaultNavigationTimeout(timeoutMs);
  await context.addCookies(toPlaywrightCookies(url, cookie));
  await context.addInitScript(installProbe);
  return context;
}

function viewUrl(url, collection, viewId) {
  return `${url}/page/${collection.documentId}?databaseViewId=${viewId}`;
}

async function waitForFirstRow(page, limitMs = timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < limitMs) {
    const firstRowAt = await page
      .evaluate(() => window.__bench?.firstRowAt ?? null)
      .catch(() => null);
    if (typeof firstRowAt === "number" && firstRowAt >= 0) return firstRowAt;
    await page.waitForTimeout(50);
  }
  return null;
}

async function failureDetail(
  page,
  fallback = `no result within ${timeoutMs} ms`,
) {
  const state = await page
    .evaluate(pageState, { topRows: 0 })
    .catch(() => ({ messages: [] }));
  return state.messages.length
    ? state.messages.join(" | ").slice(0, 300)
    : fallback;
}

async function resultGone(page, wait) {
  await page.waitForTimeout(settleMs);
  const { holds } = await page.evaluate(waitInPage, {
    timeout: 0,
    topRows: TOP_ROWS,
    ...wait,
    once: true,
  });
  if (holds) return null;
  return `The result showed, then went away: ${await failureDetail(page, "the page shows no message")}`;
}

async function mainThreadClock(page) {
  const session = await page.context().newCDPSession(page);
  await session.send("Performance.enable");
  return async () => {
    const { metrics } = await session.send("Performance.getMetrics");
    const thread = metrics.find((metric) => metric.name === "ThreadTime");
    return typeof thread?.value === "number" ? thread.value * 1000 : null;
  };
}

function cpuSpent(before, after) {
  if (before == null || after == null) return null;
  return Math.round(after >= before ? after - before : after);
}

function withCpu(cpu) {
  return cpu == null ? {} : { cpu };
}

async function openStep(page, clock, url, collection, viewId) {
  await page.goto(`${url}/favicon.ico`);
  const cpuBefore = await clock();
  await page.goto(viewUrl(url, collection, viewId), { waitUntil: "commit" });
  const firstRow = await waitForFirstRow(page);
  if (firstRow === null) {
    return { error: await failureDetail(page) };
  }
  const cpu = cpuSpent(cpuBefore, await clock());
  await page.waitForTimeout(settleMs);
  const state = await page.evaluate(pageState, { topRows: 0 });
  if (state.rowsDrawn === 0) {
    return {
      error: `The table drew rows, then none: ${await failureDetail(page, "the page shows no message")}`,
    };
  }
  return {
    metrics: { firstRow: Math.round(firstRow), ...withCpu(cpu) },
    rowsDrawn: state.rowsDrawn,
    loadMoreLabel: state.loadMoreLabel,
    heapBytes: state.heapBytes,
  };
}

async function loadReady(page, url, collection) {
  await page.goto(viewUrl(url, collection, "all"), { waitUntil: "commit" });
  const firstRow = await waitForFirstRow(page);
  if (firstRow === null) {
    throw new HarnessError(
      `The plain table did not load: ${await failureDetail(page)}`,
    );
  }
  try {
    await page
      .locator("[data-database-property-id] button")
      .first()
      .waitFor({ state: "visible", timeout: timeoutMs });
  } catch {
    throw new HarnessError("The table drew rows but no column headers");
  }
  await page.waitForTimeout(settleMs);
}

async function openHeaderMenu(page, propertyId) {
  const header = page
    .locator(`[data-database-property-id="${propertyId}"] button`)
    .first();
  try {
    await header.waitFor({ state: "visible", timeout: timeoutMs });
  } catch {
    throw new HarnessError(`No header button for property ${propertyId}`);
  }
  await header.click();
}

async function clickMenuItem(page, name) {
  const item = page.getByRole("menuitem", { name, exact: true });
  try {
    await item.first().waitFor({ state: "visible", timeout: 5000 });
  } catch {
    throw new HarnessError(`No "${name}" menu item`);
  }
  return item.first();
}

async function timedGesture(page, clock, gesture, wait) {
  await page.evaluate(armInPage);
  const cpuBefore = await clock();
  await gesture();
  const result = await withDeadline(
    page.evaluate(waitInPage, {
      timeout: timeoutMs,
      topRows: TOP_ROWS,
      ...wait,
    }),
    timeoutMs + 5000,
    "after the gesture",
  );
  const cpu = result.timedOut ? null : cpuSpent(cpuBefore, await clock());
  await page.waitForTimeout(150);
  const gestureResult = await page.evaluate(gestureInPage);
  if (!gestureResult.input) {
    throw new HarnessError(
      "The gesture reached the page without an input event",
    );
  }
  if (result.timedOut) {
    return { error: await failureDetail(page), gesture: gestureResult };
  }
  return {
    settled: Math.round(result.doneAt - gestureResult.input.at),
    cpu,
    gesture: gestureResult,
  };
}

async function sortStep(page, clock, url, collection) {
  await loadReady(page, url, collection);
  await openHeaderMenu(page, collection.propertyIds.effort);
  await (await clickMenuItem(page, "Sort")).hover();
  const target = await clickMenuItem(page, "High → low");
  const wait = {
    kind: "top-equal",
    column: collection.propertyIds.effort,
    value: "8",
  };
  const timed = await timedGesture(
    page,
    clock,
    () => target.click(NO_WAIT),
    wait,
  );
  return interactionResult(page, timed, wait);
}

async function filterStep(page, clock, url, collection) {
  await loadReady(page, url, collection);
  await openHeaderMenu(page, collection.propertyIds.waitingOn);
  await (await clickMenuItem(page, "Filter")).hover();
  const target = await clickMenuItem(page, "Filter not empty");
  const wait = {
    kind: "top-not-empty",
    column: collection.propertyIds.waitingOn,
  };
  const timed = await timedGesture(
    page,
    clock,
    () => target.click(NO_WAIT),
    wait,
  );
  return interactionResult(page, timed, wait);
}

async function loadMoreStep(page, clock, url, collection) {
  await loadReady(page, url, collection);
  const clicks = [];
  const feedback = [];
  const cpus = [];
  for (let click = 0; click < LOAD_MORE_CLICKS; click += 1) {
    const button = page.getByRole("button", { name: /^Load more rows/ });
    if ((await button.count()) === 0) break;
    const label = await button.first().textContent();
    const before = Number(/\((\d+) of/.exec(label ?? "")?.[1] ?? Number.NaN);
    if (!Number.isFinite(before)) {
      throw new HarnessError(`Unreadable load-more label "${label}"`);
    }
    const timed = await timedGesture(
      page,
      clock,
      () => button.first().click(NO_WAIT),
      {
        kind: "loaded-above",
        before,
      },
    );
    if (timed.error) return { error: timed.error };
    clicks.push(timed.settled);
    feedback.push(timed.gesture.feedback);
    cpus.push(timed.cpu);
    await page.waitForTimeout(300);
  }
  if (clicks.length === 0) {
    throw new HarnessError("No Load more rows button on the plain table");
  }
  const state = await page.evaluate(pageState, { topRows: 0 });
  return {
    metrics: {
      settled: percentile(clicks, 50),
      feedback: Math.max(...feedback),
      ...withCpu(percentile(cpus, 50)),
    },
    clicks,
    rowsDrawn: state.rowsDrawn,
    heapBytes: state.heapBytes,
  };
}

async function editStep(page, clock, url, collection, run) {
  await loadReady(page, url, collection);
  const effort = collection.propertyIds.effort;
  const state = await page.evaluate(pageState, { topRows: 1, column: effort });
  const rowId = state.topRowIds[0];
  if (!rowId) throw new HarnessError("The table has no row to edit");
  const current = Number(state.topCells[0]);
  const next = String(
    Number.isInteger(current) && current >= 1
      ? (current % 8) + 1
      : 1 + (run % 8),
  );
  const cell = page.locator(
    `[data-database-row-id="${rowId}"] [data-table-column="${effort}"]`,
  );
  try {
    await cell.click();
  } catch {
    throw new HarnessError("The first row's Effort cell could not be clicked");
  }
  const input = page.locator(
    "[data-radix-popper-content-wrapper] input, [role='dialog'] input",
  );
  try {
    await input.first().waitFor({ state: "visible", timeout: 5000 });
  } catch {
    throw new HarnessError("The Effort cell opened no input");
  }
  await input.first().fill(next);
  const wait = { kind: "cell-equal", column: effort, rowId, value: next };
  const timed = await timedGesture(
    page,
    clock,
    () => page.keyboard.press("Enter"),
    wait,
  );
  if (!timed.error) {
    timed.gone = await resultGone(page, wait);
    const saved = await page.evaluate(gestureSavedAt, timed.gesture.input.at);
    timed.saved =
      saved === null ? null : Math.round(saved - timed.gesture.input.at);
  }
  return interactionResult(page, timed);
}

function gestureSavedAt(inputAt) {
  const save = performance
    .getEntriesByType("resource")
    .find(
      (entry) =>
        entry.startTime >= inputAt &&
        /\/_agent-native\/actions\/(set-document-property|update-database-item|patch-database-items)/.test(
          entry.name,
        ),
    );
  return save ? save.responseEnd : null;
}

async function interactionResult(page, timed, wait) {
  if (timed.error) return { error: timed.error };
  const gone = wait ? await resultGone(page, wait) : timed.gone;
  if (gone) return { error: gone };
  const state = await page.evaluate(pageState, { topRows: 0 });
  return {
    metrics: {
      settled: timed.settled,
      feedback: Math.round(timed.gesture.feedback),
      ...(timed.saved !== undefined ? { saved: timed.saved } : {}),
      ...withCpu(timed.cpu),
    },
    feedbackBelowThreshold: timed.gesture.feedbackBelowThreshold,
    longTaskMs: timed.gesture.longTaskMs,
    rowsDrawn: state.rowsDrawn,
    heapBytes: state.heapBytes,
  };
}

async function runStep(context, url, cookie, collection, step, run) {
  await resetViews(url, cookie, collection);
  const page = await context.newPage();
  const body = async () => {
    const clock = await mainThreadClock(page);
    if (step === "open") return openStep(page, clock, url, collection, "all");
    if (step === "open-filtered") {
      return openStep(page, clock, url, collection, "all-up");
    }
    if (step === "sort") return sortStep(page, clock, url, collection);
    if (step === "filter") return filterStep(page, clock, url, collection);
    if (step === "load-more") {
      return loadMoreStep(page, clock, url, collection);
    }
    return editStep(page, clock, url, collection, run);
  };
  try {
    return await withDeadline(body(), stepDeadlineMs(step), "during the step");
  } catch (error) {
    if (error instanceof StallError) {
      return { error: error.message, stalled: true };
    }
    if (error instanceof HarnessError) return { unmeasured: error.message };
    const firstLine = String(error?.message ?? error).split("\n")[0];
    if (/Target crashed|Page crashed/.test(firstLine)) {
      return {
        error: `The page crashed during the step: ${firstLine}`,
        stalled: true,
      };
    }
    return { unmeasured: `The harness hit an error: ${firstLine}` };
  } finally {
    await withDeadline(page.close(), 10000, "while closing").catch(() => {});
  }
}

async function warmContext(context, url, collection) {
  const page = await context.newPage();
  const warmLimitMs = Math.max(timeoutMs, 180_000);
  const warm = async () => {
    await page.goto(viewUrl(url, collection, "all"), {
      waitUntil: "commit",
      timeout: warmLimitMs,
    });
    if ((await waitForFirstRow(page, warmLimitMs)) === null) {
      throw new Error(
        `The ${collection.size}-row collection drew no row within ${warmLimitMs} ms while warming`,
      );
    }
    await page.waitForTimeout(settleMs);
  };
  try {
    await withDeadline(warm(), warmLimitMs + 30000, "while warming");
  } finally {
    await withDeadline(page.close(), 10000, "while closing").catch(() => {});
  }
}

async function measureBlock({
  browser,
  url,
  cookie,
  collections,
  runCount,
  label,
  onResult = () => {},
}) {
  const results = [];
  let context = await newContext(browser, url, cookie);
  try {
    await warmContext(context, url, collections[0]);
    for (const collection of collections) {
      for (const step of steps) {
        for (let run = 0; run < runCount; run += 1) {
          const result = await runStep(
            context,
            url,
            cookie,
            collection,
            step,
            run,
          );
          results.push({ size: collection.size, step, run, ...result });
          onResult(results);
          if (result.stalled) {
            await withDeadline(context.close(), 15000, "while closing").catch(
              () => {},
            );
            context = await newContext(browser, url, cookie);
            await warmContext(context, url, collection);
          }
          const shown = result.metrics
            ? JSON.stringify(result.metrics)
            : result.error
              ? `FAILED ${result.error}`
              : `UNMEASURED ${result.unmeasured}`;
          console.log(
            `[bench] ${label} ${collection.size} rows ${step} ${run + 1}/${runCount}: ${shown}`,
          );
        }
      }
    }
  } finally {
    await withDeadline(context.close(), 15000, "while closing").catch(() => {});
  }
  return results;
}

function percentile(values, p) {
  const sorted = values
    .filter((value) => typeof value === "number")
    .sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  return sorted[
    Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  ];
}

function budgetedMetrics(step) {
  return Object.entries(budgets.steps[step] ?? {}).filter(
    ([, budget]) => typeof budget === "number",
  );
}

function summarize(results) {
  const summary = [];
  for (const size of sizes) {
    for (const step of steps) {
      const stepRuns = results.filter(
        (result) => result.size === size && result.step === step,
      );
      const failed = stepRuns.filter((result) => result.error);
      const unmeasured = stepRuns.filter((result) => result.unmeasured);
      const measured = stepRuns.filter((result) => result.metrics);
      const metricNames = [
        ...new Set(measured.flatMap((result) => Object.keys(result.metrics))),
      ];
      const metrics = {};
      for (const name of metricNames) {
        const values = measured.map((result) => result.metrics[name]);
        metrics[name] = {
          p50: percentile(values, 50),
          p90: percentile(values, 90),
          budget: budgets.steps[step]?.[name] ?? null,
        };
      }
      summary.push({
        size,
        step,
        runs: stepRuns.length,
        failed: failed.length,
        unmeasured: unmeasured.length,
        errors: [...new Set(failed.map((result) => result.error))],
        unmeasuredReasons: [
          ...new Set(unmeasured.map((result) => result.unmeasured)),
        ],
        rowsDrawn: percentile(
          measured.map((result) => result.rowsDrawn),
          50,
        ),
        metrics,
      });
    }
  }
  return summary;
}

function budgetVerdict(summary) {
  const misses = [];
  let unmeasured = false;
  for (const entry of summary) {
    if (entry.unmeasured > 0) unmeasured = true;
    if (entry.failed > 0) {
      misses.push(
        `${entry.size} ${entry.step} failed ${entry.failed}/${entry.runs}`,
      );
    }
    for (const [name, budget] of budgetedMetrics(entry.step)) {
      const p50 = entry.metrics[name]?.p50;
      if (p50 == null) {
        if (entry.failed === 0) unmeasured = true;
        continue;
      }
      if (p50 > budget) {
        misses.push(
          `${entry.size} ${entry.step} ${name} p50 ${p50} > ${budget} ms`,
        );
      }
    }
  }
  if (unmeasured) return { verdict: "UNMEASURED", misses };
  return { verdict: misses.length ? "FAIL" : "PASS", misses };
}

function formatSummary(summary) {
  const lines = [];
  for (const entry of summary) {
    const parts = Object.entries(entry.metrics).map(([name, value]) => {
      const budget = value.budget == null ? "" : ` (budget ${value.budget})`;
      return `${name} p50 ${value.p50} p90 ${value.p90}${budget}`;
    });
    const failures = entry.failed
      ? ` FAILED ${entry.failed}/${entry.runs}: ${entry.errors.join(" | ")}`
      : "";
    const unmeasured = entry.unmeasured
      ? ` UNMEASURED ${entry.unmeasured}/${entry.runs}: ${entry.unmeasuredReasons.join(" | ")}`
      : "";
    const drawn =
      entry.rowsDrawn == null ? "" : `, ${entry.rowsDrawn} rows drawn`;
    lines.push(
      `${String(entry.size).padStart(6)} ${entry.step.padEnd(13)} ${parts.join(", ") || "-"}${drawn}${failures}${unmeasured}`,
    );
  }
  return lines.join("\n");
}

const COMPARE_AGREEMENT = 0.85;
const COMPARE_SHIFT = 0.15;

function laneSlowerShare(mainRuns, laneRuns) {
  let slower = 0;
  for (const lane of laneRuns) {
    for (const main of mainRuns) {
      if (lane > main) slower += 1;
      else if (lane === main) slower += 0.5;
    }
  }
  return slower / (mainRuns.length * laneRuns.length);
}

function compareVerdict(blocks) {
  const comparisons = [];
  let unmeasured = false;
  for (const size of sizes) {
    for (const step of steps) {
      const pick = (side) =>
        blocks
          .filter((block) => block.side === side)
          .map((block) =>
            block.results.filter(
              (result) => result.size === size && result.step === step,
            ),
          );
      const mainBlocks = pick("main");
      const laneBlocks = pick("lane");
      const all = (sideBlocks) => sideBlocks.flat();
      if (
        [...all(mainBlocks), ...all(laneBlocks)].some(
          (result) => result.unmeasured,
        )
      ) {
        unmeasured = true;
      }
      const mainFailed = all(mainBlocks).filter(
        (result) => result.error,
      ).length;
      const laneFailed = all(laneBlocks).filter(
        (result) => result.error,
      ).length;
      if (mainFailed > 0 || laneFailed > 0) {
        comparisons.push({
          size,
          step,
          metric: "runs",
          mainFailed,
          laneFailed,
          verdict:
            laneFailed > mainFailed
              ? "broke"
              : laneFailed < mainFailed
                ? laneFailed === 0
                  ? "fixed"
                  : "better"
                : "same",
        });
      }
      const names = new Set(
        [...all(mainBlocks), ...all(laneBlocks)].flatMap((result) =>
          Object.keys(result.metrics ?? {}),
        ),
      );
      for (const metric of names) {
        const values = (sideBlocks) =>
          sideBlocks.map((block) =>
            block
              .map((result) => result.metrics?.[metric])
              .filter((value) => typeof value === "number"),
          );
        const mainValues = values(mainBlocks);
        const laneValues = values(laneBlocks);
        const mainRuns = mainValues.flat();
        const laneRuns = laneValues.flat();
        const mainP50 = percentile(mainRuns, 50);
        const laneP50 = percentile(laneRuns, 50);
        if (mainP50 == null || laneP50 == null) {
          if (mainFailed === 0 && laneFailed === 0) unmeasured = true;
          continue;
        }
        const slower = laneSlowerShare(mainRuns, laneRuns);
        const shift =
          mainP50 > 0
            ? (laneP50 - mainP50) / mainP50
            : Math.sign(laneP50 - mainP50);
        const verdict =
          slower >= COMPARE_AGREEMENT && shift >= COMPARE_SHIFT
            ? "worse"
            : slower <= 1 - COMPARE_AGREEMENT && shift <= -COMPARE_SHIFT
              ? "better"
              : "same";
        comparisons.push({
          size,
          step,
          metric,
          mainP50,
          laneP50,
          slower: Math.round(slower * 100) / 100,
          shift: Math.round(shift * 100) / 100,
          verdict,
        });
      }
    }
  }
  const worse = comparisons.filter(
    (entry) => entry.verdict === "worse" || entry.verdict === "broke",
  );
  const better = comparisons.filter(
    (entry) => entry.verdict === "better" || entry.verdict === "fixed",
  );
  const verdict = unmeasured ? "UNMEASURED" : worse.length ? "FAIL" : "PASS";
  return { verdict, comparisons, worse, better };
}

async function runSingle(browser) {
  const cookie = await signIn(baseUrl);
  const collections = [];
  for (const size of sizes) {
    collections.push(await prepareCollection(baseUrl, cookie, size));
  }
  const results = await measureBlock({
    browser,
    url: baseUrl,
    cookie,
    collections,
    runCount: runs,
    label: "run",
    onResult: (soFar) =>
      writeReport(
        {
          mode: "single",
          partial: true,
          baseUrl,
          sizes,
          steps,
          runs,
          results: soFar,
        },
        { quiet: true },
      ),
  });
  const summary = summarize(results);
  const { verdict, misses } = budgetVerdict(summary);
  writeReport({
    mode: "single",
    baseUrl,
    sizes,
    steps,
    runs,
    budgets,
    collections,
    summary,
    results,
    verdict,
    misses,
  });
  return printSingle(summary, verdict, misses);
}

function printSingle(summary, verdict, misses) {
  console.log(`\n${formatSummary(summary)}\n`);
  console.log(
    `BENCH ${verdict}${misses.length ? `: ${misses.join("; ")}` : ""}`,
  );
  return EXIT[verdict];
}

async function runCompare(browser) {
  const cookies = { main: await signIn(mainUrl), lane: await signIn(laneUrl) };
  const urls = { main: mainUrl, lane: laneUrl };
  const collections = [];
  for (const size of sizes) {
    collections.push(await prepareCollection(mainUrl, cookies.main, size));
  }
  const blocks = [];
  for (let index = 0; index < blockCount; index += 1) {
    const side = ["main", "lane", "lane", "main"][index % 4];
    const results = await measureBlock({
      browser,
      url: urls[side],
      cookie: cookies[side],
      collections,
      runCount: runsPerBlock,
      label: `${side} block ${index + 1}/${blockCount}`,
      onResult: (soFar) =>
        writeReport(
          {
            mode: "compare",
            partial: true,
            mainUrl,
            laneUrl,
            sizes,
            steps,
            blocks: [...blocks, { side, results: soFar }],
          },
          { quiet: true },
        ),
    });
    blocks.push({ side, results });
  }
  const outcome = compareVerdict(blocks);
  writeReport({
    mode: "compare",
    mainUrl,
    laneUrl,
    mainSha: args.get("main-sha") ?? null,
    laneSha: args.get("lane-sha") ?? null,
    sizes,
    steps,
    blockCount,
    runsPerBlock,
    collections,
    blocks,
    ...outcome,
  });
  return printCompare(outcome);
}

function printCompare(outcome) {
  for (const entry of outcome.comparisons) {
    const detail =
      entry.metric === "runs"
        ? `failed runs main ${entry.mainFailed}, lane ${entry.laneFailed}`
        : `main p50 ${entry.mainP50}, lane p50 ${entry.laneP50} (${entry.shift >= 0 ? "+" : ""}${Math.round(entry.shift * 100)}%), lane slower in ${Math.round(entry.slower * 100)}% of pairings`;
    console.log(
      `${String(entry.size).padStart(6)} ${entry.step.padEnd(13)} ${entry.metric.padEnd(8)} ${entry.verdict.padEnd(6)} ${detail}`,
    );
  }
  const describe = (entries) =>
    entries
      .map((entry) => `${entry.size} ${entry.step} ${entry.metric}`)
      .join(", ");
  const tail =
    outcome.verdict === "FAIL"
      ? `: worse on ${describe(outcome.worse)}`
      : outcome.better.length
        ? `: better on ${describe(outcome.better)}`
        : "";
  console.log(`COMPARE ${outcome.verdict}${tail}`);
  return EXIT[outcome.verdict];
}

function writeReport(report, { quiet = false } = {}) {
  if (!outPath) return;
  const target = resolve(outPath);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(
    target,
    `${JSON.stringify({ measuredAt: new Date().toISOString(), viewport: `${viewportWidth}x${viewportHeight}`, ...report }, null, 2)}\n`,
  );
  if (!quiet) console.log(`[bench] report written to ${target}`);
}

function judge(report) {
  if (report.mode === "compare") {
    return printCompare(compareVerdict(report.blocks));
  }
  const summary = summarize(report.results);
  const { verdict, misses } = budgetVerdict(summary);
  return printSingle(summary, verdict, misses);
}

if (judged) process.exit(judge(judged));

if (args.get("seed-only") === "true") {
  const url = compare ? mainUrl : baseUrl;
  const cookie = await signIn(url);
  for (const size of sizes) {
    const collection = await prepareCollection(url, cookie, size);
    console.log(
      `[bench] seeded ${collection.size} rows: ${url}/page/${collection.documentId}`,
    );
  }
  process.exit(0);
}

const browser = await chromium.launch({ headless: !headed });
let exitCode = EXIT.UNMEASURED;
try {
  exitCode = compare ? await runCompare(browser) : await runSingle(browser);
} finally {
  await browser.close();
}
process.exit(exitCode);
