import type { Page } from "@playwright/test";

import { expectQaText } from "./qa-fixture-title.ts";
import {
  normalizeQaTargetRoute,
  waitForQaUrl,
  runQaHistoryNavigation,
} from "./qa-history-navigation.ts";
import { assertMailConnected } from "./qa-mail-precondition.ts";
import { readOnlyQaVisibleSelector } from "./qa-read-only.ts";
import { qaAppUrl } from "./qa-shared-target.ts";
import { QA_SIGN_IN_PATH } from "./qa-sign-in-selectors.ts";

export type QaStep =
  | { goto: string }
  | { click: string }
  | { press: string }
  | { reload: true }
  | { history: "back" | "forward" }
  | { freshSignIn: true }
  | { ifVisible: string; then: QaStep[] }
  | { expectUrl: string }
  | { fill: string; value: string }
  | { expectText: string }
  | { expectVisible: string }
  | { expectHidden: string }
  | { expectAttr: string; attr: string; value: string }
  | { expectValue: string; value: string }
  | {
      action: string;
      input?: Record<string, unknown>;
      as?: string;
      method?: "GET" | "POST";
      expect?: Record<string, string | number | boolean>;
    }
  | { screenshot: string };

export type QaStepRuntime = {
  appBase: string;
  target: { app: string; write?: string };
  vars: Record<string, unknown>;
  actionReadbacks: { action: string; path: string; got: unknown }[];
  interpolate: <T>(value: T) => T;
  repeatSignIn?: (page: Page) => Promise<void>;
  callAction: <T = Record<string, unknown>>(
    page: Page,
    name: string,
    input?: Record<string, unknown>,
    method?: "GET" | "POST",
  ) => Promise<T>;
  shot: (page: Page, name: string) => Promise<void>;
};

export async function signInThroughUi({
  page,
  appBase,
  email,
  password,
  assertIdentity,
}: {
  page: Page;
  appBase: string;
  email: string;
  password: string;
  assertIdentity: (page: Page, email: string) => Promise<void>;
}): Promise<void> {
  await page.goto(`${appBase}${QA_SIGN_IN_PATH}`, {
    waitUntil: "domcontentloaded",
    timeout: 60_000,
  });
  const emailInput = page.locator('input[type="email"]:visible').first();
  await emailInput.waitFor({ timeout: 30_000 });
  await emailInput.fill(email);
  await page.getByRole("button", { name: "Use a password instead" }).click();
  await page
    .locator('input[placeholder="Enter password"]:visible')
    .fill(password);
  await page.locator('input[type="email"]:visible').first().fill(email);
  await page
    .locator('button[type="submit"]:visible', { hasText: /^Sign in$/ })
    .click();
  await page.waitForURL((url) => !url.pathname.includes("/sign-in"), {
    timeout: 45_000,
  });
  await assertIdentity(page, email);
}

export async function runStep(
  page: Page,
  step: QaStep,
  runtime: QaStepRuntime,
): Promise<void> {
  const {
    appBase,
    target,
    interpolate,
    repeatSignIn,
    callAction,
    vars,
    actionReadbacks,
    shot,
  } = runtime;
  if ("ifVisible" in step) {
    const ifVisible = interpolate(step.ifVisible);
    const shown =
      (await assertMailConnected(page, target.app, { ifVisible }, 5_000)) ??
      (await page
        .locator(ifVisible)
        .first()
        .waitFor({ state: "visible", timeout: 5_000 })
        .then(
          () => true,
          () => false,
        ));
    if (shown)
      for (const inner of step.then) await runStep(page, inner, runtime);
    return;
  }
  const s = interpolate(step);
  if (
    "click" in s ||
    "expectText" in s ||
    "expectVisible" in s ||
    "expectValue" in s ||
    "expectAttr" in s
  ) {
    await assertMailConnected(page, target.app, s, 20_000);
  }
  if ("goto" in s) {
    await page.goto(qaAppUrl(appBase, target, s.goto), {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });
  } else if ("click" in s)
    await page.locator(s.click).first().click({ timeout: 20_000 });
  else if ("press" in s) await page.keyboard.press(s.press);
  else if ("history" in s) await runQaHistoryNavigation(page, s.history);
  else if ("freshSignIn" in s) {
    if (!repeatSignIn) throw new Error("QA sign-in is unavailable");
    await page.goto("about:blank");
    await page.context().clearCookies();
    await repeatSignIn(page);
  } else if ("reload" in s)
    await page.reload({ waitUntil: "domcontentloaded", timeout: 60_000 });
  else if ("expectUrl" in s)
    await waitForQaUrl(
      page,
      target.app,
      normalizeQaTargetRoute(target.app, s.expectUrl),
      new URL(appBase).origin,
    );
  else if ("fill" in s)
    await page.locator(s.fill).first().fill(s.value, { timeout: 20_000 });
  else if ("expectText" in s)
    await expectQaText(
      target.app,
      page.url(),
      s.expectText,
      () =>
        page
          .getByText(s.expectText)
          .first()
          .waitFor({ state: "visible", timeout: 20_000 }),
      (input) => callAction(page, "search-documents", input, "GET"),
    );
  else if ("expectVisible" in s)
    await page
      .locator(
        target.write === "none"
          ? readOnlyQaVisibleSelector(
              target.app,
              page.url(),
              appBase,
              s.expectVisible,
            )
          : s.expectVisible,
      )
      .first()
      .waitFor({ state: "visible", timeout: 20_000 });
  else if ("expectHidden" in s)
    await page
      .locator(s.expectHidden)
      .first()
      .waitFor({ state: "hidden", timeout: 20_000 });
  else if ("expectValue" in s) {
    const actual = await page
      .locator(s.expectValue)
      .first()
      .inputValue({ timeout: 20_000 });
    if (actual !== s.value)
      throw new Error(
        `value=${JSON.stringify(actual)}, want ${JSON.stringify(s.value)}`,
      );
  } else if ("expectAttr" in s) {
    const loc = page.locator(s.expectAttr).first();
    await loc.waitFor({ timeout: 20_000 });
    const actual = await loc.getAttribute(s.attr);
    if (actual !== s.value)
      throw new Error(
        `${s.attr}=${JSON.stringify(actual)}, want ${JSON.stringify(s.value)}`,
      );
  } else if ("action" in s) {
    const out = await callAction(page, s.action, s.input, s.method);
    if (s.as) vars[s.as] = out;
    for (const [dotted, want] of Object.entries(s.expect ?? {})) {
      const got = dotted
        .split(".")
        .reduce<unknown>(
          (acc, part) => (acc as Record<string, unknown> | undefined)?.[part],
          out,
        );
      actionReadbacks.push({ action: s.action, path: dotted, got });
      if (got !== want)
        throw new Error(
          `${s.action} ${dotted}=${JSON.stringify(got)}, want ${JSON.stringify(want)}`,
        );
    }
  } else if ("screenshot" in s) await shot(page, s.screenshot);
}
