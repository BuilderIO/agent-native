# Permissions model

This file explains each declared permission and host in this build, and the two
behaviors that reach the most pages: the broad `<all_urls>` host permission with
its all-site content scripts, and the debugger scope. Sources:
`public/manifest.json`, `src/background.ts`, `src/debugger-scope.ts`, and
`templates/clips/shared/browser-diagnostics.ts`.

## Declarations

| Declaration                                                                 | Used for                                                                                 | When                         |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------- |
| `activeTab`                                                                 | Start a recording from the tab the user clicks                                           | Toolbar click                |
| `debugger`                                                                  | Console, exception, and fetch/XHR metadata for up to five tabs                           | Recording, developer logs on |
| `scripting`                                                                 | Resource-timing and app-activity lookback reads; content-script and page-track injection | Recording                    |
| `offscreen`                                                                 | Screen, window, camera, and microphone capture                                           | Recording                    |
| `clipboardWrite`                                                            | Copy the Clips link when a recording finishes                                            | Recording completion         |
| `contextMenus`                                                              | Arm and disarm agent capture from the toolbar icon's right-click menu                    | Agent capture                |
| `downloads`                                                                 | Local copy of a recording if finishing its upload fails                                  | Failure path only            |
| `storage`                                                                   | Settings and in-progress recording state                                                 | Always                       |
| `https://clips.agent-native.com/*`, `https://beta.clips.agent-native.com/*` | Sign-in, uploads, and diagnostics for the Clips app                                      | Recording                    |
| `https://forms.agent-native.com/*`                                          | Popup feedback form                                                                      | When the user sends feedback |
| `http://localhost/*`, `http://127.0.0.1/*`                                  | Local Clips instances                                                                    | Development                  |
| `<all_urls>`                                                                | See [Broad host permission](#broad-host-permission-all_urls)                             | See below                    |
| Content scripts on `<all_urls>`                                             | See [Broad host permission](#broad-host-permission-all_urls)                             | Every page                   |
| Content script on GitHub, Atlassian, and Jira hosts                         | Clips link previews (`github-preview-content.js`)                                        | Those hosts only             |

## Broad host permission: `<all_urls>`

`<all_urls>` is needed in this build for three reasons:

1. The Clips app URL is a setting. `readForm` in `src/options.ts` accepts any
   `http` or `https` origin, so the service worker and popup must be able to
   reach whichever origin is configured.
2. `scripting.executeScript` runs in attached debugger tabs, which need not be
   the active tab. `activeTab` covers only the tab the user clicked.
3. The all-site content scripts below run on every page.

Content scripts on `<all_urls>` (manifest `content_scripts`):

- `assets/content-history-bridge.js`, world `MAIN`, `document_start`. Wraps
  `history.pushState` and `history.replaceState` to notice in-page navigations.
  The isolated script forwards them only while a recording is active.
- `assets/content-script.js`, `document_idle`. Hosts the recording overlay. While
  a recording is active, it reports click, input, scroll, and navigation events
  as element descriptors (tag, plus id, `data-testid`, or name when present) and
  sanitized URLs. It does not send typed text or input values.

## Cross-tab overlay (`CROSS_TAB_FOLLOW`)

`src/background.ts` declares `const CROSS_TAB_FOLLOW: boolean = true;`. This is
the value in this build (checked 2026-10-10).

With `true`:

- `broadcastMount()` and `broadcastUnmount()` send to every open tab
  (`chrome.tabs.query({})`).
- The `chrome.tabs.onActivated` listener mounts the overlay on the tab the user
  switches to during a recording.
- The start tab remounts the overlay after navigation.

With `false`:

- Broadcasts go only to the start tab.
- The `onActivated` listener returns early.
- The start tab still remounts the overlay after navigation.

The overlay iframes load from `src/overlay.html`, which is in
`web_accessible_resources` for `<all_urls>`. That entry does not grant host
access.

Changing the flag does not change the manifest. `<all_urls>` stays declared
either way, because the debugger-tab lookback and content-script injection need
it.

Capture is independent of the overlay. Screen, window, and camera capture run in
the offscreen document (`getDisplayMedia` / `getUserMedia`), so the captured media
does not depend on any tab's content script.

## Debugger scope

The debugger attaches when a recording starts, if developer logs are on
(`includeDeveloperLogs`, default `true`), to:

- the tab the recording started from;
- tabs active in the last 10 minutes, most recent first (`RECENT_TAB_WINDOW_MS`);
- tabs the user switches to while recording.

The cap is `MAX_DEBUGGED_TABS = 5` (`src/debugger-scope.ts`). Over the cap, the
least recently active tab other than the focused one is detached. Its logs so far
stay in the recording.

Attached tabs are detached when the recording stops or is cancelled
(`stopRecording` / `cancelRecording`, through `deleteSession` and
`detachSession`).

The extension enables the `Runtime`, `Log`, and `Network` debugger domains.
`Network.enable` is called with `maxTotalBufferSize`, `maxResourceBufferSize`, and
`maxPostDataSize` all set to `0`. The debugger therefore does not collect request
or response bodies.

When developer logs are off, the debugger does not attach.

## Lookback

- Lookback covers up to 30 seconds before the recording started
  (`BROWSER_DIAGNOSTIC_LOOKBACK_MS = 30_000`, `templates/clips/shared/browser-diagnostics.ts`).
- Console lookback comes from the page's own console history.
- Network lookback comes from the page's Performance resource timing entries,
  read with `scripting` on each attached tab. It has URL, status, duration, and
  request type. It has no HTTP method, so the method is recorded as `UNKNOWN`. It
  has no headers or bodies.
- The page's own history limits how far back lookback reaches. The extension
  cannot see entries the page has already discarded.

## App activity

Agent-Native apps keep a short, redacted, in-memory record of their own actions,
state changes, navigation, and errors, exposed in the page as
`window.__agentNativeRecorder`. When developer logs are on:

- `scripting.executeScript` runs a function in the page's main world in the
  recording's own tab, once when the recording starts (the last 30 seconds) and
  once when it stops (since the start). Other tabs are not read.
- On pages without `window.__agentNativeRecorder`, the read finds nothing and
  records nothing.
- The result is treated as untrusted: its shape is validated, values are
  redacted with the same rules as console messages, and it is capped at 1 MB.
  The Clips app validates and redacts it again and stores it as a private blob.
- Event times use the diagnostics clock: negative before the recording started,
  with paused time left out (`src/app-activity.ts`).

## Page track

With the Rich recordings lab on (off by default), a screen recording started
from an `http` or `https` page also keeps that tab's page as a separate track, so
the page can be replayed beside the video. The service worker reads the lab with
the `get-lab-states` action when the recording starts. With the lab off, nothing
in this section runs.

- `scripting.executeScript` injects `assets/page-track-recorder.js` (main world)
  and `assets/page-track-relay.js` (isolated world) into the top frame of the
  recording's own tab, when the recording starts and each time that tab finishes
  loading a page. Other tabs are not read.
- The recorder uses rrweb to keep the page's structure, styles and changes,
  pointer moves and scrolls, and for each click the clicked element's role,
  accessible name and a short CSS selector.
- It hides what session replay hides: elements matching core's default block
  selectors (`data-private`, `.an-block`, card-number fields, fields whose name
  mentions a password, card or SSN, and others) are left out, and text under
  `.an-mask` or `[data-an-mask]` is replaced with `*`. Password inputs are
  masked. Unlike session replay, other input values are kept as typed, as they
  are in the video.
- Same-origin iframes are recorded with the page, unless the iframe matches a
  block selector: then nothing inside it is kept, including what is typed in
  it. Cross-origin iframes are left empty.
- Canvas content, fonts and images are not copied. Image URLs stay in the page.
- The offscreen document accepts the stream only from the recording's tab and
  uploads it to the Clips app with the recording. It pauses with the recording,
  stops when the recording stops, and is dropped if the recording is cancelled
  or restarted.

## Other permissions

- `clipboardWrite`: when a recording completes, the offscreen document writes the
  Clips link with `navigator.clipboard.writeText`.
- `contextMenus`: three items on the toolbar icon's right-click menu (`contexts:
["action"]`): "Arm agent capture", "Arm agent capture for Motion (60 fps)" and,
  while a surface is armed, "Disarm agent capture". Choosing an arm item grants
  `activeTab` for that tab, the same as opening the popup.
- `downloads`: `chrome.downloads.download` with `saveAs: false`, called only on
  the path where finishing the upload fails. Cancelled recordings, recordings too
  large to buffer, and very small recordings are not saved.
- `offscreen`: hosts the capture document.
- `storage`: settings (`clipsBaseUrl`, `captureSurface`, `includeCamera`,
  `includeMicrophone`, `includeDeveloperLogs`, and device IDs) in `storage.sync`.
  In-progress recording state is kept in `storage.session` and `storage.local`.

## Host permissions

- `https://clips.agent-native.com/*` and `https://beta.clips.agent-native.com/*`:
  the default and beta Clips apps.
- `https://forms.agent-native.com/*`: the popup feedback form. The popup loads
  the form schema from this host and posts feedback to it (`FEEDBACK_URL` in
  `src/popup.ts`).
- `http://localhost/*` and `http://127.0.0.1/*`: local Clips instances.
- Any other configured Clips origin is covered by `<all_urls>`.

## Chrome Web Store review

Google's review documentation says broad host permissions such as `<all_urls>`
lengthen review, and that each permission is checked for necessity:
https://developer.chrome.com/docs/webstore/review-process

The "in-depth review" dashboard banner that some third-party guides describe is
not documented by Google. This file does not rely on it.

## After a change

Run `pnpm package` in `templates/clips/chrome-extension`. It runs `pnpm build`
and then the packaging script.
