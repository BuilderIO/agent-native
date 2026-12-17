import { AsyncLocalStorage } from "node:async_hooks";

import { ActionContractError } from "@agent-native/core/action";
import { getSetting } from "@agent-native/core/settings";

export const GOOGLE_CALENDAR_PAUSE_SETTING_KEY = "googleCalendar.paused";
export const GOOGLE_CALENDAR_PAUSE_RUNTIME_TTL_MS = 5_000;

type PauseMode = boolean | "foreground-only";

export class GoogleCalendarPausedError extends ActionContractError {
  readonly code = "google_calendar_paused";
  constructor() {
    super("Google Calendar requests are paused for this deployment.", {
      errorCode: "google_calendar_paused",
      statusCode: 503,
    });
    this.name = "GoogleCalendarPausedError";
  }
}

const interactiveScope = new AsyncLocalStorage<boolean>();

export function runWithGoogleCalendarInteractiveScope<T>(
  interactive: boolean,
  work: () => Promise<T>,
): Promise<T> {
  return interactiveScope.run(interactive, work);
}

function parsePauseMode(value: unknown): PauseMode {
  if (value === true) return true;
  if (value === false || value === undefined || value === null) return false;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "foreground-only") return "foreground-only";
    if (normalized === "true" || normalized === "1" || normalized === "yes") {
      return true;
    }
    if (normalized === "" || normalized === "false" || normalized === "0") {
      return false;
    }
  }
  return true;
}

function deploymentMode(): PauseMode {
  const raw = process.env.GOOGLE_CALENDAR_PAUSED;
  return raw === undefined ? false : parsePauseMode(raw);
}

export function isDeploymentGoogleCalendarPaused(): boolean {
  return deploymentMode() === true;
}

let runtimePause: { at: number; paused: PauseMode } | undefined;

async function googleCalendarPauseModeNow(
  now: number,
  options: { fresh?: boolean },
): Promise<PauseMode> {
  const deployment = deploymentMode();
  if (isDeploymentGoogleCalendarPaused()) return true;
  let runtime: PauseMode;
  if (
    !options.fresh &&
    runtimePause &&
    now - runtimePause.at >= 0 &&
    now - runtimePause.at < GOOGLE_CALENDAR_PAUSE_RUNTIME_TTL_MS
  ) {
    runtime = runtimePause.paused;
  } else {
    let row: Awaited<ReturnType<typeof getSetting>>;
    try {
      row = await getSetting(GOOGLE_CALENDAR_PAUSE_SETTING_KEY, {
        bypassCache: true,
      });
    } catch {
      throw new ActionContractError(
        "Google Calendar pause setting is unavailable.",
        {
          errorCode: "google_calendar_pause_unavailable",
          statusCode: 503,
        },
      );
    }
    runtime = row === null ? false : parsePauseMode(row.paused);
    if (row !== null && row.paused !== true && runtime === true) {
      throw new ActionContractError(
        "Google Calendar pause setting is invalid.",
        {
          errorCode: "google_calendar_pause_invalid",
          statusCode: 503,
        },
      );
    }
    runtimePause = { at: now, paused: runtime };
  }
  return runtime === true
    ? true
    : deployment === "foreground-only" || runtime === "foreground-only"
      ? "foreground-only"
      : false;
}

export async function isGoogleCalendarPausedNow(
  now = Date.now(),
  options: { fresh?: boolean } = {},
): Promise<boolean> {
  return (await googleCalendarPauseModeNow(now, options)) === true;
}

export async function admitGoogleCalendarScope(
  options: { fresh?: boolean; now?: number } = {},
): Promise<void> {
  const mode = await googleCalendarPauseModeNow(
    options.now ?? Date.now(),
    options,
  );
  if (mode === false) return;
  if (mode === "foreground-only" && interactiveScope.getStore() === true) {
    return;
  }
  throw new GoogleCalendarPausedError();
}
