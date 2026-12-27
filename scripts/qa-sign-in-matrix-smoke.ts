#!/usr/bin/env node
/**
 * Cross-surface sign-in matrix — the browser-driven half.
 *
 * Every login fix shipped before the one sign-in journey held for exactly one
 * surface, because no test covered more than one. This script boots a real
 * template app twice — once at the root base path, once under `/chatapp` — and
 * drives the actual login document with a real browser, then embeds the app in
 * a genuinely cross-origin iframe.
 *
 * Per deploy it proves the four things a return-path regression breaks:
 *
 *   1. an anonymous visitor to a protected route reaches sign-in carrying an
 *      opaque continuation for THAT route;
 *   2. after signing in through the real form they land back on that route,
 *      not on the app root;
 *   3. a signed-in visitor hitting an auth entry path does not loop;
 *   4. a forged continuation cannot nest, cannot leave the origin, and cannot
 *      escape the app's own base path into a sibling app.
 *
 * The `/chatapp` deploy is the one that mattered: `__anBasePath()` used to be
 * marker-only, so `/chatapp/login` was not recognised as an auth entry path
 * and case 3 was a live infinite bounce.
 *
 * The request-level half of the matrix — Builder desktop proxy, Agent-Native
 * Desktop deep link, mobile WebView, MCP opaque-origin embed, identity-SSO
 * hop, `/_agent-native/open`, MCP authorize, CDN-cached shell — lives in
 * packages/core/src/server/sign-in-matrix.spec.ts. Those surfaces complete
 * sign-in through a mechanism a headless browser cannot reproduce (a separate
 * Electron cookie jar, a custom-scheme deep link, a native shell), so they are
 * asserted against the shipped runtime rather than mimed with a fake browser.
 */
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

import {
  chromium,
  type Browser,
  type BrowserContext,
  type Frame,
  type Page,
} from "@playwright/test";

import { MISSING_BROWSER_HINT } from "./playwright-browser-hint";

const repoRoot = path.resolve(import.meta.dirname, "..");
const templateDir = path.join(repoRoot, "templates", "chat");
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "an-sign-in-matrix-"));
const appPort = Number(process.env.SIGN_IN_MATRIX_SMOKE_PORT || 9351);
const embedPort = Number(process.env.SIGN_IN_MATRIX_EMBED_PORT || 9353);
const qaEmail = "qa-sign-in-matrix+autoz@example.test";
const qaPassword = "local-dev-account";
const SIGN_IN_ENTRY_PATH = "/sign-in";
const SIGN_IN_LEGACY_ENTRY_PATH = "/_agent-native/sign-in";

const PROTECTED_ROUTE = "/settings/general";

interface RunningApp {
  origin: string;
  basePath: string;
  appUrl: string;
  child: ChildProcess;
  logs: string[];
  viteReload: ViteReloadTracker;
}

interface ViteReloadTracker {
  lastReloadAt: number;
}

function requireCoreBuild(): void {
  const dist = path.join(repoRoot, "packages/core/dist/cli/index.js");
  if (fs.existsSync(dist)) return;
  throw new Error(
    `Missing ${dist}. Run \`pnpm --filter @agent-native/core build\` first.`,
  );
}

function cleanGeneratedFiles(): void {
  fs.rmSync(path.join(templateDir, ".react-router"), {
    recursive: true,
    force: true,
  });
}

function appEnv(appUrl: string, basePath: string, dataDir: string) {
  const databaseUrl = `pglite:${dataDir}`;
  return {
    ...process.env,
    APP_NAME: "chat",
    npm_package_name: "chat",
    APP_URL: appUrl,
    BETTER_AUTH_URL: appUrl,
    NODE_ENV: "development",
    AGENT_NATIVE_DISABLE_AUTO_DEV_ACCOUNT: "1",
    AUTH_SKIP_EMAIL_VERIFICATION: "1",
    AUTH_MAGIC_LINK: "0",
    BETTER_AUTH_SECRET: "sign-in-matrix-smoke-secret",
    DATABASE_URL: databaseUrl,
    VITE_APP_BASE_PATH: basePath,
    APP_BASE_PATH: basePath,
    NETLIFY: "",
    VERCEL: "",
    CF_PAGES: "",
    DEPLOY_URL: "",
    URL: "",
    NO_COLOR: "1",
  };
}

async function waitForReady(appUrl: string, logs: string[]): Promise<void> {
  const deadline = Date.now() + 180_000;
  let lastError = "";
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${appUrl}/_agent-native/ping`, {
        redirect: "manual",
        signal: AbortSignal.timeout(2_000),
      });
      if (response.status < 500) return;
      lastError = `HTTP ${response.status}`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    await new Promise((resolve) => setTimeout(resolve, 750));
  }
  throw new Error(
    `chat did not become ready at ${appUrl}: ${lastError}\n${logs
      .slice(-100)
      .join("")}`,
  );
}

async function startApp(basePath: string): Promise<RunningApp> {
  const origin = `http://127.0.0.1:${appPort}`;
  const appUrl = `${origin}${basePath}`;
  const dataDir = path.join(
    tmpRoot,
    `chat${basePath.replace(/\//g, "-")}-pglite`,
  );
  const logs: string[] = [];
  const viteReload: ViteReloadTracker = { lastReloadAt: 0 };
  cleanGeneratedFiles();
  const child = spawn(
    path.join(templateDir, "node_modules/.bin/vite"),
    ["--host", "127.0.0.1", "--port", String(appPort), "--strictPort"],
    {
      cwd: templateDir,
      env: appEnv(appUrl, basePath, dataDir),
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
    },
  );
  const appendLog = (chunk: Buffer | string) => {
    const text = chunk.toString();
    logs.push(text);
    if (
      text.includes("reloading the page") ||
      text.includes("optimized dependencies changed")
    ) {
      viteReload.lastReloadAt = Date.now();
    }
  };
  child.stdout.on("data", appendLog);
  child.stderr.on("data", appendLog);
  child.on("exit", (code, signal) => {
    logs.push(`\n[chat] exited code=${code} signal=${signal}\n`);
  });

  const running = { origin, basePath, appUrl, child, logs, viteReload };
  try {
    await waitForReady(appUrl, logs);
    const doc = await (await fetch(`${appUrl}${SIGN_IN_ENTRY_PATH}`)).text();
    const authData = doc.match(
      /<script type="application\/json" id="agent-native-auth-data">([\s\S]*?)<\/script>/,
    );
    assert.ok(
      authData &&
        (JSON.parse(authData[1]!) as { appBasePath?: string }).appBasePath ===
          basePath,
      `the server on ${appUrl} is not serving base path ${JSON.stringify(basePath)}`,
    );
    return running;
  } catch (error) {
    try {
      await stopApp(running);
    } catch (cleanupError) {
      throw new Error(
        `${error instanceof Error ? error.message : String(error)}\n` +
          `Failed to clean up the generated chat process: ${cleanupError instanceof Error ? cleanupError.message : String(cleanupError)}`,
        { cause: error },
      );
    }
    throw error;
  }
}

async function waitForViteDepsQuiet(
  viteReload: ViteReloadTracker,
  logs: string[],
  options: { quietMs?: number; timeoutMs?: number } = {},
): Promise<void> {
  const quietMs = options.quietMs ?? (process.env.CI ? 8_000 : 4_000);
  const timeoutMs = options.timeoutMs ?? 120_000;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (Date.now() - viteReload.lastReloadAt >= quietMs) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error(
    `Vite dep optimization did not settle within ${timeoutMs}ms ` +
      `(lastReloadAt=${viteReload.lastReloadAt}).\n${logs.slice(-120).join("")}`,
  );
}

function markViteBrowserActivity(viteReload: ViteReloadTracker): void {
  viteReload.lastReloadAt = Date.now();
}

async function portIsFree(): Promise<boolean> {
  try {
    await fetch(`http://127.0.0.1:${appPort}/_agent-native/ping`, {
      redirect: "manual",
      signal: AbortSignal.timeout(1_000),
    });
    return false;
  } catch {
    return true;
  }
}

function signalProcessTree(child: ChildProcess, signal: NodeJS.Signals): void {
  if (process.platform === "win32") {
    child.kill(signal);
    return;
  }
  if (!child.pid) return;
  try {
    process.kill(-child.pid, signal);
  } catch {
    // The process group may already have exited.
  }
}

async function stopApp(running: RunningApp): Promise<void> {
  signalProcessTree(running.child, "SIGTERM");
  await Promise.race([
    new Promise<void>((resolve) => running.child.once("exit", () => resolve())),
    new Promise<void>((resolve) => setTimeout(resolve, 5_000)),
  ]);
  signalProcessTree(running.child, "SIGKILL");
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (await portIsFree()) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`port ${appPort} is still held after stopping the app`);
}

async function launchBrowser(): Promise<Browser> {
  const channel =
    process.env.PLAYWRIGHT_CHANNEL ||
    (process.env.CI || process.env.GITHUB_ACTIONS ? "" : "chrome");
  if (!channel) return await chromium.launch({ headless: true });
  try {
    return await chromium.launch({ channel, headless: true });
  } catch (channelError) {
    if (process.env.PLAYWRIGHT_CHANNEL) throw channelError;
    try {
      return await chromium.launch({ headless: true });
    } catch (bundledError) {
      const first =
        channelError instanceof Error
          ? channelError.message.split("\n")[0]
          : String(channelError);
      const second =
        bundledError instanceof Error
          ? bundledError.message.split("\n")[0]
          : String(bundledError);
      throw new Error(
        [
          "Could not launch Playwright Chromium.",
          `Chrome channel error: ${first}`,
          `Bundled Chromium error: ${second}`,
          MISSING_BROWSER_HINT,
        ].join("\n"),
      );
    }
  }
}

function decodeToken(token: string): string {
  let b64 = token.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4 !== 0) b64 += "=";
  return decodeURIComponent(Buffer.from(b64, "base64").toString("binary"));
}

function encodeToken(path: string): string {
  return Buffer.from(encodeURIComponent(path), "utf8").toString("base64url");
}

function isAuthEntryPath(pathname: string, basePath: string): boolean {
  if (
    pathname.endsWith(SIGN_IN_ENTRY_PATH) ||
    pathname.endsWith(SIGN_IN_LEGACY_ENTRY_PATH)
  ) {
    return true;
  }
  const rest =
    basePath && pathname.startsWith(basePath)
      ? pathname.slice(basePath.length) || "/"
      : pathname;
  return rest === "/login" || rest === "/signup";
}

function pathnameOf(url: string): string {
  return new URL(url).pathname;
}

function fullPathOf(url: string): string {
  const parsed = new URL(url);
  return parsed.pathname + parsed.search + parsed.hash;
}

function isNavigationInterruption(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /net::ERR_ABORTED|navigation.*(?:abort|interrupt)|(?:abort|interrupt).*navigation/i.test(
    message,
  );
}

async function navigateAndSettle(
  page: Page,
  url: string,
  settleMs = 6_000,
  viteReload?: ViteReloadTracker,
  logs?: string[],
): Promise<string[]> {
  const seen: string[] = [];
  const listener = (frame: Frame) => {
    if (frame === page.mainFrame()) seen.push(frame.url());
  };
  page.on("framenavigated", listener);
  try {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const reloadAtStart = viteReload?.lastReloadAt ?? 0;
      let interrupted = false;
      try {
        await page.goto(url, { waitUntil: "commit", timeout: 60_000 });
      } catch (error) {
        if (!isNavigationInterruption(error) || attempt === 3) {
          throw error;
        }
        interrupted = true;
        if (viteReload && logs) {
          await waitForViteDepsQuiet(viteReload, logs);
        } else {
          await page.waitForTimeout(500);
        }
        try {
          await page.waitForLoadState("domcontentloaded", { timeout: 10_000 });
        } catch {
          // The page may still be moving between documents; the next attempt
          // will preserve the original navigation error if it never settles.
        }
      }
      if (viteReload && logs) await waitForViteDepsQuiet(viteReload, logs);
      if (
        viteReload &&
        viteReload.lastReloadAt > reloadAtStart &&
        attempt < 3
      ) {
        seen.length = 0;
        continue;
      }
      if (interrupted && page.url() !== url) continue;
      break;
    }
    if (viteReload && logs) await waitForViteDepsQuiet(viteReload, logs);
    await page.waitForTimeout(settleMs);
  } finally {
    page.off("framenavigated", listener);
  }
  return seen;
}

async function reachSignIn(
  page: Page,
  url: string,
  viteReload: ViteReloadTracker,
  logs: string[],
): Promise<URL> {
  let lastUrl = "";
  for (let attempt = 0; attempt < 4; attempt++) {
    markViteBrowserActivity(viteReload);
    try {
      await page.goto(url, { waitUntil: "commit", timeout: 60_000 });
    } catch (error) {
      if (!isNavigationInterruption(error)) throw error;
      lastUrl = page.url();
      continue;
    }
    try {
      await page.waitForURL(
        /(?:^|\/)sign-in(?:[?#/]|$)|\/_agent-native\/sign-in(?:[?#/]|$)/,
        { timeout: 30_000 },
      );
    } catch {
      lastUrl = page.url();
      continue;
    }
    await waitForViteDepsQuiet(viteReload, logs);
    return new URL(page.url());
  }
  throw new Error(
    `anonymous visitor never reached sign-in from ${url} (stuck at ${lastUrl})`,
  );
}

async function signInThroughTheRealForm(
  page: Page,
  viteReload: ViteReloadTracker,
  logs: string[],
): Promise<void> {
  markViteBrowserActivity(viteReload);
  await waitForViteDepsQuiet(viteReload, logs);
  const fullOptionsToggle = page.locator("#local-dev-full-options");
  if (await fullOptionsToggle.isVisible()) await fullOptionsToggle.click();

  const signupTab = page.locator('.tab[data-tab="signup"]');
  const signupForm = page.locator("#signup-form");
  if (
    !(await signupTab.evaluate((element) =>
      element.classList.contains("active"),
    ))
  ) {
    await signupTab.click();
  }
  await signupForm.waitFor({ state: "visible", timeout: 30_000 });
  await page.fill("#s-email", qaEmail);
  await page.fill("#s-pass", qaPassword);
  await page.fill("#s-pass2", qaPassword);
  await page.click("#signup-form button[type=submit]");
}

async function runDeploySuite(
  context: BrowserContext,
  app: RunningApp,
): Promise<void> {
  const label = app.basePath || "/ (root)";
  const page = await context.newPage();
  const protectedPath = `${app.basePath}${PROTECTED_ROUTE}`;

  const gateUrl = await reachSignIn(
    page,
    `${app.origin}${protectedPath}`,
    app.viteReload,
    app.logs,
  );
  assert.equal(
    gateUrl.pathname,
    `${app.basePath}${SIGN_IN_ENTRY_PATH}`,
    `[${label}] the gate must send the visitor to this app's sign-in entry, under its own base path`,
  );
  const token = gateUrl.searchParams.get("c");
  assert.ok(token, `[${label}] the gate must carry a c continuation`);
  assert.equal(
    decodeToken(token),
    protectedPath,
    `[${label}] the continuation must round-trip the exact requested route, query and hash included`,
  );
  assert.ok(
    !/[/?:]|%2F/i.test(token),
    `[${label}] the continuation must be opaque, not a re-encoded URL: ${token}`,
  );
  assert.equal(
    gateUrl.searchParams.get("return"),
    null,
    `[${label}] new producers must not emit the legacy ?return= grammar`,
  );

  await signInThroughTheRealForm(page, app.viteReload, app.logs);
  await page.waitForURL((url) => pathnameOf(url.toString()) === protectedPath, {
    timeout: 60_000,
  });
  await waitForViteDepsQuiet(app.viteReload, app.logs);
  assert.equal(
    fullPathOf(page.url()),
    protectedPath,
    `[${label}] sign-in must resume the original route, not the app root`,
  );

  // Observe independent redirects in parallel without shortening the bounce detection window.
  const pages = await Promise.all([
    page,
    context.newPage(),
    context.newPage(),
    context.newPage(),
  ]);
  async function checkCases<T>(
    cases: T[],
    check: (page: Page, item: T) => Promise<void>,
  ) {
    const pending = cases.values();
    await Promise.all(
      pages.map(async (tab) => {
        for (const item of pending) await check(tab, item);
      }),
    );
  }
  await checkCases(
    ["/login", "/signup", SIGN_IN_ENTRY_PATH, SIGN_IN_LEGACY_ENTRY_PATH],
    async (page, entry) => {
      const entryPath = `${app.basePath}${entry}`;
      const visited = await navigateAndSettle(
        page,
        `${app.origin}${entryPath}`,
        6_000,
        app.viteReload,
        app.logs,
      );
      const landed = pathnameOf(page.url());
      assert.equal(
        isAuthEntryPath(landed, app.basePath),
        false,
        `[${label}] a signed-in visitor must be moved off ${entryPath}, got ${landed}`,
      );
      const authEntryVisits = visited.filter((url) =>
        isAuthEntryPath(pathnameOf(url), app.basePath),
      );
      assert.ok(
        authEntryVisits.length <= 1,
        `[${label}] ${entryPath} bounced through the auth entry more than once: ${authEntryVisits.join(" -> ")}`,
      );
    },
  );

  const forged: Array<[string, string]> = [
    ["nested sign-in", encodeToken(`${app.basePath}${SIGN_IN_ENTRY_PATH}`)],
    [
      "nested legacy sign-in",
      encodeToken(`${app.basePath}${SIGN_IN_LEGACY_ENTRY_PATH}`),
    ],
    ["nested login", encodeToken(`${app.basePath}/login`)],
    ["absolute url", encodeToken("https://evil.example/pwned")],
    ["protocol relative", encodeToken("//evil.example/pwned")],
    ["backslash relative", encodeToken("/\\evil.example/pwned")],
    ["sibling app", encodeToken("/otherapp/admin")],
    ["not a token at all", "https://evil.example/pwned"],
  ];
  await checkCases(forged, async (page, [name, badToken]) => {
    if (name === "sibling app" && !app.basePath) return;
    const target = `${app.origin}${app.basePath}${SIGN_IN_ENTRY_PATH}?c=${encodeURIComponent(badToken)}`;
    const visited = await navigateAndSettle(
      page,
      target,
      6_000,
      app.viteReload,
      app.logs,
    );
    const landed = pathnameOf(page.url());
    const trail = visited.map((url) => fullPathOf(url)).join(" -> ");
    assert.equal(
      isAuthEntryPath(landed, app.basePath),
      false,
      `[${label}] forged continuation (${name}) left the visitor stuck at ${landed} (trail: ${trail || "no navigation"})`,
    );
    assert.ok(
      landed === (app.basePath || "/") || landed.startsWith(`${app.basePath}/`),
      `[${label}] forged continuation (${name}) escaped to ${landed}`,
    );
    assert.equal(
      new URL(page.url()).origin,
      app.origin,
      `[${label}] forged continuation (${name}) left the origin`,
    );
  });

  await Promise.all(pages.map((tab) => tab.close()));
}

/**
 * Surface: third-party iframe embed.
 *
 * `localhost` and `127.0.0.1` are different origins to the browser, so a page
 * served from one framing the app on the other is a genuine third-party frame
 * — same cookie partitioning rules a Builder preview embed hits. What this
 * asserts is the WHERE-YOU-LAND half: the framed gate redirects the FRAME to
 * this app's sign-in with the right continuation and never busts out to the
 * top window. Whether the cookie is delivered inside a partitioned frame is a
 * separate, unfixed problem (see the changeset).
 */
async function runIframeSuite(
  context: BrowserContext,
  app: RunningApp,
): Promise<void> {
  const parentOrigin = `http://localhost:${embedPort}`;
  const framed = `${app.origin}${app.basePath}${PROTECTED_ROUTE}`;
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(
      `<!doctype html><title>embed host</title><iframe id="app" style="width:900px;height:700px" src="${framed}"></iframe>`,
    );
  });
  await new Promise<void>((resolve) =>
    server.listen(embedPort, "127.0.0.1", resolve),
  );

  const page = await context.newPage();
  try {
    await page.goto(parentOrigin, { waitUntil: "commit", timeout: 60_000 });
    const deadline = Date.now() + 120_000;
    let frameUrl = "";
    while (Date.now() < deadline) {
      const frame = page.frames().find((f) => f !== page.mainFrame());
      frameUrl = frame?.url() ?? "";
      if (frameUrl.includes(SIGN_IN_ENTRY_PATH)) break;
      await page.waitForTimeout(500);
    }
    assert.ok(
      frameUrl.includes(SIGN_IN_ENTRY_PATH),
      `framed anonymous visitor never reached sign-in (frame at ${frameUrl || "<none>"})`,
    );
    const token = new URL(frameUrl).searchParams.get("c");
    assert.ok(token, "framed sign-in must carry a c continuation");
    assert.equal(
      decodeToken(token),
      `${app.basePath}${PROTECTED_ROUTE}`,
      "framed sign-in must resume the route the frame asked for",
    );
    assert.equal(
      new URL(page.url()).origin,
      parentOrigin,
      "the framed gate must never navigate the top window",
    );
  } finally {
    await page.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

async function main(): Promise<void> {
  requireCoreBuild();
  let browser: Browser | null = null;
  let running: RunningApp | null = null;
  try {
    browser = await launchBrowser();

    for (const basePath of ["", "/chatapp"]) {
      running = await startApp(basePath);
      const context = await browser.newContext({
        viewport: { width: 1280, height: 900 },
      });
      try {
        await runDeploySuite(context, running);
        if (!basePath) {
          const anonymous = await browser.newContext();
          try {
            await runIframeSuite(anonymous, running);
          } finally {
            await anonymous.close();
          }
        }
      } catch (err) {
        const logs = running.logs.slice(-120).join("");
        const message =
          err instanceof Error ? err.stack || err.message : String(err);
        throw new Error(`${message}\n\nRecent chat logs:\n${logs}`);
      } finally {
        await context.close();
      }
      await stopApp(running);
      running = null;
    }

    console.log("qa-sign-in-matrix-smoke: clean");
    console.log("  browser-driven surfaces:");
    console.log("    1. top-level app, root base path (control case)");
    console.log("    2. non-root base path /chatapp (the live bounce)");
    console.log("    3. third-party iframe embed (return path only)");
    console.log("  per surface: gate -> opaque c -> resume exact route,");
    console.log("               signed-in auth entry does not loop,");
    console.log("               forged continuations cannot nest or escape");
    console.log(
      "  request-level surfaces: packages/core/src/server/sign-in-matrix.spec.ts",
    );
  } finally {
    if (running) await stopApp(running);
    if (browser) await browser.close();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
    cleanGeneratedFiles();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.stack || err.message : err);
  process.exit(1);
});
