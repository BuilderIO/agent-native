/**
 * Remote app configuration for the Calendar web client.
 *
 * The deployment serves a minimum web-version gate and two poll intervals. The
 * client never reads a raw file: a read-only action returns this validated
 * shape, and the server resolves the values from the deployment environment.
 * Interval units are minutes.
 */

export type CalendarMinimumWebVersion = {
  /** Build timestamp (seconds) the running app must be at least. */
  timestamp: number;
  /** When true an outdated build is blocked instead of prompted. */
  required: boolean;
};

export type CalendarRemoteConfig = {
  minimumWebVersion: CalendarMinimumWebVersion;
  /** Minutes between background event reads. */
  incrementalSyncInterval: number;
  /** Minutes between retries while the calendar API is in maintenance. */
  maintenanceRetryInterval: number;
  /**
 * This deploy can receive Google Calendar push notices (a public https origin). Only then does
 * the open calendar ask for push channels; otherwise it makes no extra request at all.
 */
  googlePush: boolean;
};

export type CalendarWebUpdateState = {
  /** The running build is older than the config's minimum. */
  outdated: boolean;
  forceUpdate: boolean;
};

export const DEFAULT_CALENDAR_REMOTE_CONFIG: CalendarRemoteConfig = {
  minimumWebVersion: { timestamp: 0, required: false },
  incrementalSyncInterval: 30,
  maintenanceRetryInterval: 0.5,
  googlePush: false,
};

/**
 * Deployment environment keys for the remote config. They are read on the
 * server by `get-calendar-web-config`, so a deploy can raise the minimum
 * without shipping new client code and an already-open tab picks it up on its
 * next poll.
 */
export const CALENDAR_REMOTE_CONFIG_ENV = {
  minimumWebVersion: "CALENDAR_MINIMUM_WEB_VERSION",
  minimumWebVersionRequired: "CALENDAR_MINIMUM_WEB_VERSION_REQUIRED",
  incrementalSyncInterval: "CALENDAR_INCREMENTAL_SYNC_INTERVAL",
  maintenanceRetryInterval: "CALENDAR_MAINTENANCE_RETRY_INTERVAL",
} as const;

function positiveMinutes(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

function parseMinimumWebVersion(raw: unknown): CalendarMinimumWebVersion {
  const fallback = DEFAULT_CALENDAR_REMOTE_CONFIG.minimumWebVersion;
  if (!raw || typeof raw !== "object") return fallback;
  const record = raw as Record<string, unknown>;
  return {
    timestamp:
      typeof record.timestamp === "number" &&
      Number.isFinite(record.timestamp) &&
      record.timestamp >= 0
        ? record.timestamp
        : fallback.timestamp,
    required:
      typeof record.required === "boolean"
        ? record.required
        : fallback.required,
  };
}

/**
 * Validate a raw config payload field by field, falling back to the built-in
 * default for any value that is missing or the wrong shape. A broken field
 * never discards the other valid fields.
 */
export function parseCalendarRemoteConfig(raw: unknown): CalendarRemoteConfig {
  if (!raw || typeof raw !== "object") return DEFAULT_CALENDAR_REMOTE_CONFIG;
  const record = raw as Record<string, unknown>;
  return {
    minimumWebVersion: parseMinimumWebVersion(record.minimumWebVersion),
    incrementalSyncInterval: positiveMinutes(
      record.incrementalSyncInterval,
      DEFAULT_CALENDAR_REMOTE_CONFIG.incrementalSyncInterval,
    ),
    maintenanceRetryInterval: positiveMinutes(
      record.maintenanceRetryInterval,
      DEFAULT_CALENDAR_REMOTE_CONFIG.maintenanceRetryInterval,
    ),
    googlePush: record.googlePush === true,
  };
}

export function calendarWebUpdateState(
  currentVersion: number,
  config: CalendarRemoteConfig,
): CalendarWebUpdateState {
  const outdated = config.minimumWebVersion.timestamp > currentVersion;
  return {
    outdated,
    forceUpdate: outdated && config.minimumWebVersion.required,
  };
}

export type CalendarRemoteConfigEnv = Record<string, string | undefined>;

function envMinutes(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function envBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === "") return fallback;
  const normalized = value.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return fallback;
}

/**
 * Resolve the deployment's remote config from environment variables, validated
 * through the same parser as any other payload. Unset or malformed keys fall
 * back to the built-in defaults, so the neutral deployment never forces a
 * reload.
 */
export function readCalendarRemoteConfigFromEnv(
  env: CalendarRemoteConfigEnv = {},
): CalendarRemoteConfig {
  const defaults = DEFAULT_CALENDAR_REMOTE_CONFIG;
  const rawTimestamp = env[CALENDAR_REMOTE_CONFIG_ENV.minimumWebVersion];
  const parsedTimestamp = envMinutes(
    rawTimestamp,
    defaults.minimumWebVersion.timestamp,
  );
  return parseCalendarRemoteConfig({
    minimumWebVersion: {
      timestamp: parsedTimestamp >= 0 ? parsedTimestamp : 0,
      required: envBoolean(
        env[CALENDAR_REMOTE_CONFIG_ENV.minimumWebVersionRequired],
        defaults.minimumWebVersion.required,
      ),
    },
    incrementalSyncInterval: envMinutes(
      env[CALENDAR_REMOTE_CONFIG_ENV.incrementalSyncInterval],
      defaults.incrementalSyncInterval,
    ),
    maintenanceRetryInterval: envMinutes(
      env[CALENDAR_REMOTE_CONFIG_ENV.maintenanceRetryInterval],
      defaults.maintenanceRetryInterval,
    ),
  });
}
