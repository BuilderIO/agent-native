import { chromium, type Page } from "@playwright/test";
import { describe, expect, it } from "vitest";

import { animationPauseBridgeScript } from "../../../../.generated/bridge/animation-pause.generated";
import { embeddedWheelBridgeScript } from "../../../../.generated/bridge/embedded-wheel.generated";

const bridge = embeddedWheelBridgeScript
  .replace("__EMBEDDED_WHEEL_FORWARDING_ENABLED__", "true")
  .replace("__EMBEDDED_SPACE_KEY_FORWARDING_ENABLED__", "false")
  .replace("__EDITING_SAFETY_ENABLED__", "true")
  .replace("__INTERACTION_MODE__", "false");

const PAGE = `<!doctype html><html><head><style>
  @keyframes spin { to { transform: rotate(360deg) } }
  @keyframes fade { to { opacity: 0.5 } }
  .spin { animation: spin 1s linear infinite }
  .entrance { animation: fade 30s linear 1 }
  .hv:hover { animation: pulse 30s linear 1 }
  .held { animation-play-state: paused }
</style>
<style data-agent-native-motion>@keyframes pulse { to { opacity: 0.5 } }</style>
</head><body>
  <div id="loop" class="spin" style="width:20px;height:20px"></div>
  <div id="entrance" class="entrance" style="width:20px;height:20px"></div>
  <div id="late" style="width:20px;height:20px"></div>
  <div id="hv" class="hv" style="width:40px;height:40px"></div>
  <div id="linked" class="linked" style="width:20px;height:20px"></div>
</body></html>`;

async function withPage(run: (page: Page) => Promise<void>) {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(PAGE);
    await page.evaluate(() => {
      const w = window as unknown as { __getAnimationsCalls: number };
      w.__getAnimationsCalls = 0;
      const original = Document.prototype.getAnimations;
      Document.prototype.getAnimations = function (this: Document) {
        w.__getAnimationsCalls++;
        return original.call(this);
      };
    });
    // An Edit document carries both bridges, as DesignCanvas injects them.
    await page.addScriptTag({ content: animationPauseBridgeScript });
    await page.addScriptTag({ content: bridge });
    await run(page);
  } finally {
    await browser.close();
  }
}

const animationName = (page: Page, id: string) =>
  page.evaluate(
    (id) => getComputedStyle(document.getElementById(id)!).animationName,
    id,
  );

const walks = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { __getAnimationsCalls: number })
        .__getAnimationsCalls,
  );

const safetyStyle = (page: Page) =>
  page.evaluate(() => {
    const style = document.querySelector(
      "style[data-agent-native-editing-safety-style]",
    );
    return style ? style.textContent : null;
  });

const hostMessage = (page: Page, message: Record<string, unknown>) =>
  page.evaluate((message) => {
    window.postMessage(message, "*");
    return new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  }, message);

const gestureMode = (page: Page, editingSafetyEnabled: boolean) =>
  hostMessage(page, {
    type: "embedded-canvas-gesture-mode",
    wheelEnabled: true,
    spaceKeyForwardingEnabled: false,
    editingSafetyEnabled,
  });

describe("editing safety keeps tracking animations without a resync per host message", () => {
  it("freezes an infinite loop at load and keeps finite entrances", async () => {
    await withPage(async (page) => {
      expect(await animationName(page, "loop")).toBe("none");
      expect(await animationName(page, "entrance")).toBe("fade");
      expect(await safetyStyle(page)).toContain("animation-name:none");
    });
  });

  it("stays frozen across repeated gesture-mode messages with the same flag", async () => {
    await withPage(async (page) => {
      for (let i = 0; i < 5; i++) await gestureMode(page, true);
      expect(await animationName(page, "loop")).toBe("none");
      expect(await animationName(page, "entrance")).toBe("fade");
    });
  });

  it("releases the freeze when the flag turns off and applies it again when it turns on", async () => {
    await withPage(async (page) => {
      await gestureMode(page, false);
      expect(await safetyStyle(page)).toBeNull();
      expect(await animationName(page, "loop")).toBe("spin");
      await gestureMode(page, false);
      expect(await animationName(page, "loop")).toBe("spin");
      await gestureMode(page, true);
      expect(await animationName(page, "loop")).toBe("none");
      expect(await safetyStyle(page)).toContain("animation-name:none");
    });
  });

  it("freezes a loop that starts after load", async () => {
    await withPage(async (page) => {
      await gestureMode(page, true);
      await page.evaluate(() =>
        document.getElementById("late")!.classList.add("spin"),
      );
      await expect
        .poll(() => animationName(page, "late"), { timeout: 3000 })
        .toBe("none");
    });
  });

  it("does not walk document.getAnimations() for same-flag messages, and does when the flag turns on", async () => {
    await withPage(async (page) => {
      await gestureMode(page, true);
      const settled = await walks(page);
      for (let i = 0; i < 10; i++) await gestureMode(page, true);
      expect(settled).toBeGreaterThan(0);
      expect(await walks(page)).toBe(settled);
      // Turning it off only removes the style; turning it on reads the cascade.
      await gestureMode(page, false);
      const off = await walks(page);
      await gestureMode(page, true);
      expect(await walks(page)).toBeGreaterThan(off);
    });
  });

  it("freezes a managed animation started by :hover", async () => {
    await withPage(async (page) => {
      await gestureMode(page, true);
      expect(await animationName(page, "hv")).toBe("none");
      await page.hover("#hv");
      await expect
        .poll(() => animationName(page, "hv"), { timeout: 3000 })
        .toBe("none");
    });
  });

  it("freezes a managed animation from a stylesheet that finishes loading later", async () => {
    await withPage(async (page) => {
      await gestureMode(page, true);
      await page.evaluate(() => {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href =
          "data:text/css," +
          encodeURIComponent(".linked{animation:pulse 30s linear 1}");
        document.head.appendChild(link);
      });
      await expect
        .poll(() => animationName(page, "linked"), { timeout: 3000 })
        .toBe("none");
    });
  });

  it("puts the freeze style back when page script removes it", async () => {
    await withPage(async (page) => {
      await gestureMode(page, true);
      await page.evaluate(() =>
        document
          .querySelector("style[data-agent-native-editing-safety-style]")!
          .remove(),
      );
      await expect
        .poll(() => animationName(page, "loop"), { timeout: 3000 })
        .toBe("none");
      expect(await safetyStyle(page)).toContain("animation-name:none");
    });
  });

  it("pauses and resumes animations on request", async () => {
    await withPage(async (page) => {
      const state = () =>
        page.evaluate(() => ({
          style: !!document.querySelector(
            "style[data-agent-native-animations-paused]",
          ),
          playState: getComputedStyle(document.getElementById("entrance")!)
            .animationPlayState,
        }));
      await hostMessage(page, { type: "set-animations-paused", paused: true });
      expect(await state()).toEqual({ style: true, playState: "paused" });
      await gestureMode(page, true);
      expect(await state()).toEqual({ style: true, playState: "paused" });
      await hostMessage(page, { type: "set-animations-paused", paused: false });
      expect(await state()).toEqual({ style: false, playState: "running" });
      expect(await animationName(page, "loop")).toBe("none");
    });
  });

  it("leaves the page's own animation-play-state rules working after a resume", async () => {
    await withPage(async (page) => {
      await page.evaluate(() => {
        document
          .getElementById("late")
          ?.animate([{ opacity: 1 }, { opacity: 0 }], 30_000);
      });
      const playStates = () =>
        page.evaluate(() => {
          const states = (id: string) =>
            (document.getElementById(id)?.getAnimations() ?? []).map(
              (animation) => animation.playState,
            );
          return { css: states("entrance"), script: states("late") };
        });
      await hostMessage(page, { type: "set-animations-paused", paused: true });
      expect(await playStates()).toEqual({
        css: ["paused"],
        script: ["paused"],
      });
      await hostMessage(page, { type: "set-animations-paused", paused: false });
      expect(await playStates()).toEqual({
        css: ["running"],
        script: ["running"],
      });
      await page.evaluate(() =>
        document.getElementById("entrance")?.classList.add("held"),
      );
      expect((await playStates()).css).toEqual(["paused"]);
    });
  });
});
