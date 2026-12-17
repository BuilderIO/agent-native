/**
 * Lightweight calendar-settings route helpers.
 *
 * The settings pages module (`CalendarSettingsPages.tsx`) is large and is only
 * needed once the settings surface opens. Several shell surfaces (the studio
 * chrome and the add-calendar-account dialog) only need to build a settings
 * link, so those helpers live here with no heavy imports. The settings module
 * re-exports them to keep its public API unchanged.
 */

export const CALENDAR_SETTINGS_PAGE_IDS = {
  general: "calendar-general",
  meetingNotes: "calendar-meeting-notes",
  menuBar: "calendar-menu-bar",
  profile: "calendar-profile",
  notifications: "calendar-notifications",
  conferencing: "calendar-conferencing",
  accounts: "calendar-accounts",
  createCalendar: "calendar-create",
  subscribeCalendar: "calendar-subscribe",
  exportCalendar: "calendar-export",
  importCalendar: "calendar-import",
  account: "calendar-account",
  workspaces: "calendar-workspaces",
  workspace: "calendar-workspace",
  silentPrepBot: "calendar-silent-prep-bot",
  conflictPreview: "calendar-conflict-preview",
} as const;

export type CalendarSettingsPageId =
  (typeof CALENDAR_SETTINGS_PAGE_IDS)[keyof typeof CALENDAR_SETTINGS_PAGE_IDS];

export const CALENDAR_SETTINGS_DEFAULT_PAGE_ID =
  CALENDAR_SETTINGS_PAGE_IDS.general;

export type CalendarSettingsSection =
  | "general"
  | "meeting-notes"
  | "menu-bar"
  | "profile"
  | "notifications"
  | "conferencing"
  | "calendar-account"
  | "calendar-workspaces"
  | "calendar-workspace";

const CALENDAR_SETTINGS_SECTION_PAGE_IDS: Record<
  CalendarSettingsSection,
  CalendarSettingsPageId
> = {
  general: CALENDAR_SETTINGS_PAGE_IDS.general,
  "meeting-notes": CALENDAR_SETTINGS_PAGE_IDS.meetingNotes,
  "menu-bar": CALENDAR_SETTINGS_PAGE_IDS.menuBar,
  profile: CALENDAR_SETTINGS_PAGE_IDS.profile,
  notifications: CALENDAR_SETTINGS_PAGE_IDS.notifications,
  conferencing: CALENDAR_SETTINGS_PAGE_IDS.conferencing,
  "calendar-account": CALENDAR_SETTINGS_PAGE_IDS.accounts,
  "calendar-workspaces": CALENDAR_SETTINGS_PAGE_IDS.workspaces,
  "calendar-workspace": CALENDAR_SETTINGS_PAGE_IDS.workspace,
};

export function calendarSettingsPathForSection(
  section: CalendarSettingsSection,
): string {
  return `/settings/${CALENDAR_SETTINGS_SECTION_PAGE_IDS[section]}`;
}

/**
 * The title each settings page gives the window. An open settings page titles the window `{page
 * title} · {app name}` instead of the visible calendar period. Pages with no title here (this app's
 * own workspace pages) fall back to the plain `Settings` title used for the settings entry itself.
 */
export const CALENDAR_SETTINGS_PAGE_TITLE_KEYS: Record<
  CalendarSettingsPageId,
  string
> = {
  "calendar-general": "calendarStudio.settingsPageTitle.general",
  "calendar-meeting-notes": "calendarStudio.settingsPageTitle.meetingNotes",
  "calendar-menu-bar": "calendarStudio.settingsPageTitle.menuBar",
  "calendar-profile": "calendarStudio.settingsPageTitle.profile",
  "calendar-notifications": "calendarStudio.settingsPageTitle.notifications",
  "calendar-conferencing": "calendarStudio.settingsPageTitle.conferencing",
  "calendar-account": "calendarStudio.settingsPageTitle.calendarAccount",
  "calendar-accounts": "calendarStudio.settingsPageTitle.calendarAccount",
  "calendar-create": "calendarStudio.settingsPageTitle.createCalendar",
  "calendar-subscribe": "calendarStudio.settingsPageTitle.subscribeCalendar",
  "calendar-export": "calendarStudio.settingsPageTitle.exportCalendar",
  "calendar-import": "calendarStudio.settingsPageTitle.importCalendar",
  "calendar-workspaces": "calendarStudio.settingsPageTitle.settings",
  "calendar-workspace": "calendarStudio.settingsPageTitle.settings",
  "calendar-silent-prep-bot": "calendarStudio.settingsPageTitle.silentPrepBot",
  "calendar-conflict-preview":
    "calendarStudio.settingsPageTitle.conflictPreview",
};

/** The title for a bare or unknown settings path. */
export const CALENDAR_SETTINGS_DEFAULT_TITLE_KEY =
  "calendarStudio.settingsPageTitle.settings";

/**
 * The settings entry itself, as opposed to a page it opens: the `/settings` page and its `⌘,`
 * shortcut. Its window title is the plain `Settings`, while the page it shows keeps its own title
 * when another entry opens it.
 */
export const CALENDAR_SETTINGS_ENTRY = "settings";

export type CalendarSettingsEntry = typeof CALENDAR_SETTINGS_ENTRY;

/** `history.state` key for the settings entry a navigation asked for. */
export const CALENDAR_SETTINGS_ENTRY_STATE_KEY = "calendarSettingsEntry";

const CALENDAR_SETTINGS_ENTRY_STATE: Record<string, CalendarSettingsEntry> =
  Object.freeze({
    [CALENDAR_SETTINGS_ENTRY_STATE_KEY]: CALENDAR_SETTINGS_ENTRY,
  });

/** The router state that asks for the settings entry's own title. */
export function calendarSettingsEntryState(): Record<
  string,
  CalendarSettingsEntry
> {
  return CALENDAR_SETTINGS_ENTRY_STATE;
}

/** The settings entry a router state asked for, if it asked for one. */
export function calendarSettingsEntryFromState(
  state: unknown,
): CalendarSettingsEntry | null {
  if (!state || typeof state !== "object") return null;
  const value = (state as Record<string, unknown>)[
    CALENDAR_SETTINGS_ENTRY_STATE_KEY
  ];
  return value === CALENDAR_SETTINGS_ENTRY ? CALENDAR_SETTINGS_ENTRY : null;
}

/** True for the paths the settings entry itself answers. */
export function calendarSettingsEntryPath(pathname: string): boolean {
  const local = localSettingsPathname(pathname);
  return (
    local === "/settings" ||
    local === "/settings/" ||
    local === "/settings/account"
  );
}

const SETTINGS_PATH = "/settings";
const SETTINGS_PATH_PREFIX = `${SETTINGS_PATH}/`;
const SETTINGS_PAGE_IDS_BY_LENGTH = Object.values(
  CALENDAR_SETTINGS_PAGE_IDS,
).sort((left, right) => right.length - left.length);

/** Names a URL's hash or `?section=` uses for each settings page. */
const CALENDAR_SETTINGS_PAGE_NAMES: ReadonlyMap<
  string,
  CalendarSettingsPageId
> = new Map([
  // A page's own id, as `/settings/<page>` names it.
  ...Object.values(CALENDAR_SETTINGS_PAGE_IDS).map(
    (pageId) => [pageId, pageId] as const,
  ),
  // `?section=` and the section hashes name the same pages.
  ...Object.entries(CALENDAR_SETTINGS_SECTION_PAGE_IDS),
]);

function localSettingsPathname(pathname: string): string {
  const mountEnd = pathname.indexOf(SETTINGS_PATH_PREFIX);
  if (mountEnd > 0) return pathname.slice(mountEnd);
  // A bare mounted entry (`/dispatch/settings`) has no segment after it.
  if (
    mountEnd < 0 &&
    pathname.length > SETTINGS_PATH.length &&
    pathname.endsWith(SETTINGS_PATH)
  ) {
    return SETTINGS_PATH;
  }
  return pathname;
}

/** The workspace mount a pathname carries (`/dispatch`), or an empty string. */
function workspaceMountPrefix(pathname: string): string {
  return pathname.slice(
    0,
    pathname.length - localSettingsPathname(pathname).length,
  );
}

/** The settings page a pathname shows (`/settings/<page>`), if it names one. */
export function calendarSettingsPageIdForPath(
  pathname: string,
): CalendarSettingsPageId | null {
  const local = localSettingsPathname(pathname);
  const rest = local.startsWith(SETTINGS_PATH_PREFIX)
    ? local.slice(SETTINGS_PATH_PREFIX.length)
    : "";
  if (!rest) return null;
  const pageId = SETTINGS_PAGE_IDS_BY_LENGTH.find(
    (candidate) => rest === candidate || rest.startsWith(`${candidate}/`),
  );
  return pageId ?? null;
}

export function calendarSettingsItemIdForPath(pathname: string): string | null {
  const pageId = calendarSettingsPageIdForPath(pathname);
  if (!pageId) return null;
  const local = localSettingsPathname(pathname);
  const tail = local
    .slice(SETTINGS_PATH_PREFIX.length + pageId.length)
    .split("/")
    .find(Boolean);
  return tail ? decodeSettingsName(tail) : null;
}

export function calendarSettingsPagePath(
  pageId: string,
  itemId?: string | null,
): string {
  return `${SETTINGS_PATH_PREFIX}${pageId}${
    itemId ? `/${encodeURIComponent(itemId)}` : ""
  }`;
}

/**
 * The settings page a URL names through its hash or `?section=`, if it names
 * one. The shared settings router resolves both, and it resolves them to the
 * same pages this module titles.
 *
 * Only page names count. An anchor that names a row (`#appearance`) is not a
 * page, so it leaves the pathname in charge.
 */
export function calendarSettingsSelectedPageId(
  hash: string,
  search: string,
): CalendarSettingsPageId | null {
  const section = search
    ? (new URLSearchParams(search).get("section")?.trim() ?? "")
    : "";
  const hashName = decodeSettingsName(hash.replace(/^#/, ""));
  for (const name of [hashName, section]) {
    const pageId = name ? CALENDAR_SETTINGS_PAGE_NAMES.get(name) : undefined;
    if (pageId) return pageId;
  }
  return null;
}

function decodeSettingsName(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    // coercion-ok: a malformed hash is matched by its raw text, exactly as the
    // shared settings router matches it.
    return segment;
  }
}

/** What a settings navigation asked for, alongside the page it opened. */
export interface CalendarSettingsTitleContext {
  hash?: string;
  search?: string;
  /**
 * The entry the navigation asked for. The settings entry and the separate general-settings page
 * open the same page, and only their window titles differ.
 */
  entry?: CalendarSettingsEntry | null;
}

/** The window-title key for the settings page a URL shows. */
export function calendarSettingsPageTitleKey(
  pathname: string,
  context: CalendarSettingsTitleContext = {},
): string {
  if (context.entry === CALENDAR_SETTINGS_ENTRY) {
    // The settings entry itself: it titles the window `Settings`, whichever page it opens.
    return CALENDAR_SETTINGS_DEFAULT_TITLE_KEY;
  }
  const pageId =
    calendarSettingsPageIdForPath(pathname) ??
    calendarSettingsSelectedPageId(context.hash ?? "", context.search ?? "");
  return pageId
    ? CALENDAR_SETTINGS_PAGE_TITLE_KEYS[pageId]
    : CALENDAR_SETTINGS_DEFAULT_TITLE_KEY;
}

const CALENDAR_SETTINGS_LEGACY_DESTINATIONS: Record<
  string,
  CalendarSettingsPageId
> = {
  "/settings": CALENDAR_SETTINGS_PAGE_IDS.general,
  "/settings/account": CALENDAR_SETTINGS_PAGE_IDS.general,
  "/settings/general": CALENDAR_SETTINGS_PAGE_IDS.general,
  "/settings/meeting-notes": CALENDAR_SETTINGS_PAGE_IDS.meetingNotes,
  "/settings/profile": CALENDAR_SETTINGS_PAGE_IDS.profile,
  "/settings/conferencing": CALENDAR_SETTINGS_PAGE_IDS.conferencing,
  "/settings/menu-bar": CALENDAR_SETTINGS_PAGE_IDS.menuBar,
  "/settings/notifications": CALENDAR_SETTINGS_PAGE_IDS.notifications,
  "/settings/calendars": CALENDAR_SETTINGS_PAGE_IDS.accounts,
  "/settings/accounts": CALENDAR_SETTINGS_PAGE_IDS.accounts,
};

/**
 * The current settings path for an older one, or null when none matches.
 *
 * A URL that names a page in its hash or `?section=` belongs to the shared
 * settings router: rewriting the pathname over it would open whatever page
 * the pathname names instead of the one the URL actually asked for, so the
 * older path is left alone there.
 */
export function calendarSettingsLegacyDestination(
  pathname: string,
  hash = "",
  search = "",
): string | null {
  if (calendarSettingsSelectedPageId(hash, search)) return null;
  const pageId =
    CALENDAR_SETTINGS_LEGACY_DESTINATIONS[
      localSettingsPathname(pathname).replace(/\/+$/, "")
    ];
  return pageId ? `${workspaceMountPrefix(pathname)}/settings/${pageId}` : null;
}

const DECLARED_SETTINGS_SEGMENTS: ReadonlySet<string> = new Set([
  "account",
  "general",
  "notifications",
  "notion",
  "calendar",
  "meeting-notes",
  "menu-bar",
  "calendars",
  "accounts",
  "conferencing",
  "profile",
  "feature-gates",
]);

const DECLARED_SETTINGS_ACCOUNT_SEGMENTS: ReadonlySet<string> = new Set([
  "notion",
  "calendar",
]);

export function calendarSettingsUnknownPath(
  pathname: string,
  hash = "",
  search = "",
): boolean {
  const local = localSettingsPathname(pathname);
  if (!local.startsWith(SETTINGS_PATH_PREFIX)) return false;
  if (calendarSettingsSelectedPageId(hash, search)) return false;
  if (calendarSettingsPageIdForPath(local)) return false;
  const [head, ...rest] = local
    .slice(SETTINGS_PATH_PREFIX.length)
    .split("/")
    .filter(Boolean);
  if (!head) return false;
  if (rest.length === 0) return !DECLARED_SETTINGS_SEGMENTS.has(head);
  return !(rest.length === 1 && DECLARED_SETTINGS_ACCOUNT_SEGMENTS.has(head));
}

export const CALENDAR_GOOGLE_PERMISSIONS_PATH = "/google-permissions";

export function calendarGooglePermissionsPath(): string {
  return CALENDAR_GOOGLE_PERMISSIONS_PATH;
}
