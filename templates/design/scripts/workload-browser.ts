import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium, type Page } from "@playwright/test";

export async function benchmarkBrowser(
  desktopScheduling: boolean,
  headed: boolean,
) {
  if (!desktopScheduling) {
    const server = await chromium.launchServer({
      channel: "chromium",
      headless: !headed,
    });
    const browser = await chromium.connect(server.wsEndpoint());
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
    });
    return {
      browser,
      context,
      pid: server.process().pid!,
      newPage: () => context.newPage(),
      close: async () => {
        await browser.close();
        await server.close();
      },
    };
  }
  const dir = mkdtempSync(
    join(
      process.env.DESIGN_FOOTPRINT_DESKTOP_TEMP ?? tmpdir(),
      "design-visibility-",
    ),
  );
  const proc = spawn(
    chromium.executablePath(),
    [
      "--no-first-run",
      "--no-default-browser-check",
      "--no-sandbox",
      "--remote-debugging-port=0",
      "--remote-debugging-address=127.0.0.1",
      "--user-data-dir=" + dir,
      "--window-size=1280,900",
      "about:blank",
    ],
    { stdio: "ignore", detached: true },
  );
  const exit = once(proc, "exit");
  async function close() {
    if (proc.pid !== undefined) {
      try {
        process.kill(-proc.pid, "SIGTERM");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
      }
    }
    await exit;
    if (!process.env.DESIGN_FOOTPRINT_DESKTOP_TEMP) {
      rmSync(dir, {
        recursive: true,
        force: true,
        maxRetries: 10,
        retryDelay: 200,
      });
    }
  }
  try {
    let port = "";
    for (let i = 0; i < 100 && !port; i++) {
      if (proc.exitCode !== null || proc.signalCode !== null)
        throw Error("Desktop Chromium exited before debugging port discovery");
      try {
        port = readFileSync(join(dir, "DevToolsActivePort"), "utf8").split(
          "\n",
        )[0];
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      }
      if (!port) await new Promise((r) => setTimeout(r, 100));
    }
    if (!/^\d+$/.test(port)) throw Error("No desktop Chromium debugging port");
    const browser = await chromium.connectOverCDP("http://127.0.0.1:" + port, {
      noDefaults: true,
    });
    const context = browser.contexts()[0];
    let first: Page | undefined = context.pages()[0];
    const newPage = async () => {
      const page = first ?? (await context.newPage());
      first = undefined;
      const cdp = await context.newCDPSession(page);
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width: 1280,
        height: 800,
        deviceScaleFactor: 1,
        mobile: false,
      });
      return page;
    };
    return {
      browser,
      context,
      pid: proc.pid!,
      newPage,
      close: async () => {
        await browser.close();
        await close();
      },
    };
  } catch (e) {
    await close();
    throw e;
  }
}
