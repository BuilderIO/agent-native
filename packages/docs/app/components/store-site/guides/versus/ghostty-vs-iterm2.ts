// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { ghosttyIterm2Guide } from "../../task-pages";
import type { VersusGuide } from "./types";

const evidence =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/ghostty-iterm2/README.md";
const feedbackEvidence =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/community/december/database-and-tools-followup.md";
const ghosttyDocs = "https://ghostty.org/docs/";
const itermDocs = "https://iterm2.com/";

const speedMethod =
  "Both terminals ran in the same session on an Apple M4 Mac mini at 128 columns by 47 rows in Menlo 13pt using alternate-screen mode with no scrollback, so scrollback limits did not enter the run. We alternated order across three rounds and timed from the first byte sent until the terminal answered a Primary Device Attributes query after the last line, which marks parser and screen-buffer completion rather than every intermediate visible frame.";

function clip(name: string, alt: string, caption?: string) {
  const path = "/store-preview/guides/ghostty-vs-iterm2/" + name;
  return {
    src: path + ".mp4",
    poster: path + ".webp",
    width: 1280,
    height: 800,
    alt,
    ...(caption && { caption }),
  };
}

const time = (task: string, ms: number[]) => ({
  task,
  ms,
  attempts: 3,
  rounds: [1, 2, 3],
});

export const ghosttyVsIterm2: VersusGuide = {
  ...ghosttyIterm2Guide,
  slug: "ghostty-vs-iterm2",
  heading: "Ghostty vs iTerm2",
  lead: "Ghostty and iTerm2 are free, open-source macOS terminals with tabs, split panes, output search and a drop-down hotkey window. **Ghostty keeps configuration in plain text, runs on Linux too and stays minimal.** **iTerm2 stays on macOS and adds clickable Settings, per-project profiles, native tmux integration, Triggers and a Python scripting API.**",
  quickTake:
    "**Choose Ghostty** if you want a **minimal, cross-platform terminal** with sensible defaults and Git-friendly plain-text config.\n**Choose iTerm2** if you stay on macOS and want **clickable Settings, automatic profiles, native tmux control mode, background session recovery or Triggers and Python automation**.",
  interfaceIntro:
    "Everyday split panes and search feel familiar in both apps, but changing settings works in opposite ways. Ghostty edits a plain-text config file and reloads it live in place. iTerm2 opens a native macOS Settings window with clickable tabs for Profiles, Colors, Text, Keys and Triggers.",
  apps: [
    {
      id: "ghostty",
      name: "Ghostty",
      opening: clip(
        "ghostty-split-search",
        "Ghostty running a synthetic test suite in the left pane, git log in the right pane and highlighting both ERR_TIMEOUT matches in search.",
        "Ghostty 1.4.0 running tests in the left pane, git log in the right pane and searching ERR_TIMEOUT with both matches highlighted.",
      ),
      interfaceClip: clip(
        "ghostty-settings",
        "Ghostty editing font size and theme in its plain-text config file and reloading live in place.",
        "Editing Ghostty\u2019s plain-text config file to change font size and theme, then reloading live in place with Command+Shift+Comma.",
      ),
      text: {
        intro:
          "Ghostty opens straight to a quiet prompt with native macOS tabs, thin split dividers and a Metal renderer. You change behavior by editing a plain-text file and reloading it in place.",
        good: [
          "**Zero-config defaults and fast raw output throughput.** Ghostty embeds JetBrains Mono and Nerd Font icons out of the box, ships over 800 built-in themes and finished our ungraded alternate-screen output throughput stress test far ahead of iTerm2 on the same Mac.",
          "**Git-friendly plain-text config and Linux parity.** Every option lives in one readable file you can sync across macOS and Linux machines, alongside CLI commands to inspect active settings, themes and keybind actions.",
        ],
        bad: [
          "**No Settings window yet.** Discovering or changing an option means looking up its key name in the docs or CLI instead of clicking through preferences.",
          "**Fewer built-in power features.** Ghostty has no native tmux control mode, no regex Triggers, no Python plugin runtime and no background daemon that keeps running shell processes alive if the app closes (use tmux for persistent shells).",
        ],
        clip: clip(
          "ghostty-cli",
          "Ghostty listing built-in themes, keybind actions and active configuration values from its command-line helper.",
          "Inspecting Ghostty\u2019s built-in themes, keybind actions and active config values with its command-line helper.",
        ),
        questions: [],
        quotes: [
          {
            kind: "good",
            text: "Ghostty just feels fast, clean, and out of the way in the best possible sense.",
            source: "foobarincaps on Hacker News",
            url: "https://news.ycombinator.com/item?id=47210436",
          },
          {
            kind: "good",
            text: 'My first try was to find a "debloated iTerm2", and then I found out that Ghostty\u2019s settings aren\u2019t the burden that I thought they would be',
            source: "lucasoshiro on Hacker News",
            url: "https://news.ycombinator.com/item?id=50274374",
          },
          {
            kind: "bad",
            text: "I think Ghostty is great for the most part but I keep going back to iTerm2, personally. iTerm just feel less buggy.",
            source: "sick_of_slop on Hacker News",
            url: "https://news.ycombinator.com/item?id=50400974",
          },
          {
            kind: "bad",
            text: "I really liked ghostty but had to switch back to iTerm because (to my surprise) ghostty didn\u2019t have persistent scrollback, or tmux support, or (I think) the background daemon that keeps iTerm\u2019s UI app independent of its shell sessions and makes restart nondisruptive.",
            source: "Lobsters",
            url: "https://lobste.rs/c/j5fqjx",
          },
        ],
      },
    },
    {
      id: "iterm2",
      name: "iTerm2",
      outside: {
        icon: "iterm2.png",
        href: itermDocs,
        action: "Visit iTerm2",
        price: {
          label: "Free",
          note: "Free and open source on macOS under the GPL. Optional AI features use your own provider key or a local model.",
          url: itermDocs,
        },
      },
      reports: {
        name: "iTerm2",
        period: "June 2023 to December 2026",
        sources: [
          {
            label: "Hacker News",
            counts: [17, 4, 17],
          },
          {
            label: "G2",
            counts: [1, 3, 0],
          },
        ],
        href: feedbackEvidence,
        love: "Users praise native tmux integration, searchable output, per-project profiles and mature macOS stability.",
        miss: "Critics cite a dense Settings interface, plist-based preferences instead of plain text and slower output under heavy logs.",
      },
      opening: clip(
        "iterm2-split-search",
        "iTerm2 running the same synthetic test suite in the left pane, git log in the right pane and highlighting both ERR_TIMEOUT matches in search.",
        "iTerm2 3.7.11 running the same split-pane test and git log workflow and searching ERR_TIMEOUT with both matches highlighted.",
      ),
      interfaceClip: clip(
        "iterm2-settings",
        "iTerm2 Settings window showing clickable tabs for Profiles, Colors, Text, Keys and Advanced options.",
        "Configuring profiles, colors, keys and advanced options inside iTerm2\u2019s native macOS Settings window.",
      ),
      text: {
        intro:
          "iTerm2 is a mature macOS terminal built around clickable Settings, per-project Profiles and deep workflow tools such as tmux control mode, Triggers and Python scripting.",
        good: [
          "**Mature power features built in.** Native tmux -CC windows, automatic profile switching by host or folder, dimmed inactive panes, Broadcast Input, Instant Replay and regex Triggers all ship in the app without third-party wrappers.",
          "**Deep automation and crash resilience.** A full Python API lets you script panes, status bars and hooks, while iTerm2\u2019s background iTermServer process can keep running shell jobs alive across unexpected UI crashes and prompted updates.",
        ],
        bad: [
          "**Much slower in our heavy output stress test.** Under multi-hundred-megabyte synthetic streams of logs, ANSI colors and Japanese text in alternate-screen mode, iTerm2 finished well behind Ghostty on the same Mac.",
          "**Mac-only and denser to configure.** There is no Linux version, main preferences live in a plist rather than one plain-text file (though Dynamic Profiles accept JSON), and its sprawling Settings dialog can feel crowded.",
        ],
        clip: clip(
          "iterm2-automation",
          "iTerm2 showing a JSON Dynamic Profile HighlightTrigger automatically highlighting ERR_TIMEOUT errors during test output.",
          "An iTerm2 Dynamic Profile HighlightTrigger automatically highlighting ERR_TIMEOUT lines as the test suite runs.",
        ),
        questions: [],
        quotes: [
          {
            kind: "good",
            text: "Search and tmux integration are where iTerm2 really shines imo.",
            source: "ashton314 on Hacker News",
            url: "https://news.ycombinator.com/item?id=50401502",
          },
          {
            kind: "good",
            text: "I have small compact tabs which I color code dynamically with iTerm2 and also custom profiles with custom keyboard keys overrides by program and directory.",
            source: "therealmarv on Hacker News",
            url: "https://news.ycombinator.com/item?id=50266396",
          },
          {
            kind: "bad",
            text: "A big reason I gave up iTerm2 was that it didn\u2019t use a plain text file as its native configuration format",
            source: "Myrmornis on Hacker News",
            url: "https://news.ycombinator.com/item?id=50405896",
          },
          {
            kind: "bad",
            text: "When there\u2019s heavy logging, I\u2019ve seen it lag.",
            source: "devsda on Hacker News",
            url: "https://news.ycombinator.com/item?id=50363857",
          },
        ],
      },
    },
  ],
  gridIntro:
    "Both terminals cover macOS basics such as tabs, split panes, output search and a global drop-down window. Ghostty leans on zero-config defaults, bundled themes, Git-friendly text config and Linux support. iTerm2 adds clickable preferences, native tmux control mode, background session recovery, Triggers and a Python API.",
  grid: {
    apps: ["Ghostty", "iTerm2"],
    rows: [
      {
        id: "splits-tabs",
        name: "Native tabs and split panes",
        values: ["verified", "verified"],
        note: "Both split vertically with Cmd+D and horizontally with Cmd+Shift+D on macOS. iTerm2 adds optional per-pane title bars and dims inactive panes by default.",
        sources: [
          ghosttyDocs + "config/keybind/reference",
          itermDocs + "documentation-one-page.html",
        ],
      },
      {
        id: "hotkey-window",
        name: "Drop-down hotkey window",
        values: ["verified", "verified"],
        note: "Configured via keybind and quick-terminal-position in Ghostty, or through a Hotkey Window profile in iTerm2 Settings.",
        sources: [
          ghosttyDocs + "config/reference",
          itermDocs + "documentation-hotkey.html",
        ],
      },
      {
        id: "search",
        name: "Search scrollback output",
        values: ["verified", "verified"],
        note: "Ghostty added built-in scrollback search in version 1.3. iTerm2 adds regex search, live filtering and single-command search when shell integration is installed.",
        sources: [
          ghosttyDocs + "install/release-notes/1-3-0",
          itermDocs + "documentation-command-selection.html",
        ],
      },
      {
        id: "bundled-themes",
        name: "Large built-in theme library with dark/light switching",
        values: ["verified", "partial"],
        note: "Ghostty bundles over 800 themes and switches automatically via theme = dark:...,light:.... iTerm2 supports separate Light and Dark mode colors per profile, but ships a small preset list and relies on importing third-party .itermcolors files.",
        sources: [
          ghosttyDocs + "features/theme",
          itermDocs + "documentation-preferences.html",
        ],
      },
      {
        id: "gui-settings",
        name: "Clickable Settings UI",
        values: ["missing", "verified"],
        note: "Ghostty uses a plain-text config file plus a Command Palette with no GUI settings dialog. iTerm2 exposes profiles, colors, keys, triggers and advanced toggles in a native Settings window.",
        sources: [
          ghosttyDocs + "config",
          itermDocs + "documentation-preferences.html",
        ],
      },
      {
        id: "text-config",
        name: "Single plain-text config file",
        values: ["verified", "partial"],
        note: "Ghostty stores every setting in one key = value text file that reloads live. iTerm2 stores global settings in a plist file, though Dynamic Profiles let you manage profile definitions as JSON or plist files in Git.",
        sources: [
          ghosttyDocs + "config",
          itermDocs + "documentation-dynamic-profiles.html",
        ],
      },
      {
        id: "tmux-control",
        name: "Native tmux control mode (tmux -CC)",
        values: ["missing", "verified"],
        note: "iTerm2 maps tmux windows and panes directly to native macOS tabs and splits via tmux -CC. Ghostty runs standard tmux inside the terminal with normal tmux keybindings.",
        sources: [
          ghosttyDocs + "features",
          itermDocs + "documentation-tmux-integration.html",
        ],
      },
      {
        id: "live-sessions",
        name: "Keep live shells across UI crashes and updates",
        values: ["missing", "verified"],
        note: "Ghostty\u2019s window-save-state restores macOS window and pane layout with fresh shells; keeping shells alive after closing Ghostty requires a multiplexer such as tmux. iTerm2\u2019s Session Restoration keeps jobs behind iTermServer across UI crashes (tested) and prompted updates (per docs) when macOS Close windows when quitting an application is off and iTerm2 General > Startup uses the system restoration setting. Normal Cmd+Q ends jobs by default (configurable in Settings > Advanced), and rebooting ends jobs.",
        sources: [
          ghosttyDocs + "config/reference#window-save-state",
          itermDocs + "documentation-restoration.html",
        ],
      },
      {
        id: "profile-automation",
        name: "Triggers, coprocesses, automatic profiles and Broadcast Input",
        values: ["missing", "verified"],
        note: "iTerm2 can switch profiles by host or directory, match regex Triggers on output, run coprocesses, broadcast typing to all panes and scrub history with Instant Replay.",
        sources: [
          ghosttyDocs + "features",
          itermDocs + "documentation-triggers.html",
        ],
      },
      {
        id: "scripting",
        name: "Scripting and automation API",
        values: ["partial", "verified"],
        note: "Ghostty exposes a native macOS AppleScript dictionary (since 1.3), CLI introspection commands and custom GLSL shaders, with no built-in plugin runtime. iTerm2 ships a Python API, Triggers and bundled shell utilities.",
        sources: [
          ghosttyDocs + "features/applescript",
          itermDocs + "python-api/",
        ],
      },
      {
        id: "linux",
        name: "Runs on Linux as well as macOS",
        values: ["verified", "missing"],
        note: "Ghostty builds natively for macOS and Linux using the same configuration syntax. iTerm2 is macOS only.",
        sources: [ghosttyDocs + "features", itermDocs],
      },
    ],
  },
  performance: {
    ungraded: true,
    summary:
      "**Ghostty finished our alternate-screen output throughput stress test far faster than iTerm2** on the same Mac. Because this synthetic test writes hundreds of megabytes into an alternate screen with no scrollback and times the Device Attributes reply rather than visible frames or typing latency, we keep these timings ungraded.",
    text: {
      scope:
        "Ungraded alternate-screen output throughput stress test (no scrollback) for Ghostty 1.4.0 and iTerm2 3.7.11 at 128 columns by 47 rows in Menlo 13pt.",
      method: speedMethod,
      limits:
        "This synthetic stress test measures alternate-screen byte processing with no scrollback, not typing latency, cold startup, memory growth, scrollback search or everyday interactive responsiveness. Stopping the clock on a Primary Device Attributes query confirms parser and buffer completion rather than every visible painted frame. For the Japanese text payload, we did not verify whether either terminal stayed on its GPU fast path or fell back to software font rendering for CJK glyphs.",
      evidence,
      shortLabels: {
        "Alternate-screen throughput: 4.19M server log lines (398 MB)":
          "Server log (398 MB)",
        "Alternate-screen throughput: 2.10M colored test lines (216 MB)":
          "Colored test output (216 MB)",
        "Alternate-screen throughput: 2.10M Japanese lines (279 MB)":
          "Japanese text (279 MB)",
      },
    },
    trial: {
      summary:
        "In our ungraded alternate-screen stress test with no scrollback, Ghostty finished all three multi-hundred-megabyte payloads in around a second or less, while iTerm2 took 11.6 to 48.4 seconds on the same Mac.",
      method: speedMethod,
      source: evidence,
      images: [],
      runs: [
        {
          app: "Ghostty",
          tasks: [
            time(
              "Alternate-screen throughput: 4.19M server log lines (398 MB)",
              [852.299, 824.911, 834.295],
            ),
            time(
              "Alternate-screen throughput: 2.10M colored test lines (216 MB)",
              [1058.864, 1059.845, 1060.877],
            ),
            time(
              "Alternate-screen throughput: 2.10M Japanese lines (279 MB)",
              [610.747, 601.234, 611.933],
            ),
          ],
        },
        {
          app: "iTerm2",
          tasks: [
            time(
              "Alternate-screen throughput: 4.19M server log lines (398 MB)",
              [11509.216, 11756.739, 11607.504],
            ),
            time(
              "Alternate-screen throughput: 2.10M colored test lines (216 MB)",
              [21629.944, 22026.182, 21868.858],
            ),
            time(
              "Alternate-screen throughput: 2.10M Japanese lines (279 MB)",
              [47768.115, 49128.291, 48376.901],
            ),
          ],
        },
      ],
    },
  },
  stories: [
    {
      kind: "story",
      id: "scripting-and-extensions",
      heading: "How do you configure, script and extend each terminal?",
      blocks: [
        {
          text: [
            "**Ghostty keeps configuration in plain text and limits scripting to macOS AppleScript, keybind actions and shaders.** Put key = value lines in ~/.config/ghostty/config, inspect every default with ghostty +show-config --default --docs in the ",
            {
              text: "Ghostty configuration reference",
              href: ghosttyDocs + "config/reference",
            },
            ", browse presets in ",
            {
              text: "our Ghostty themes guide",
              href: "/apps/guides/ghostty-themes/",
            },
            ", or bind any of Ghostty\u2019s 88 ",
            {
              text: "keybind actions",
              href: ghosttyDocs + "config/keybind/reference",
            },
            ". On macOS, Ghostty 1.3+ ships ",
            {
              text: "AppleScript support",
              href: ghosttyDocs + "features/applescript",
            },
            " exposing window, tab and terminal objects plus split, input text and perform action for launcher and editor automation. Ghostty does not ship an in-app plugin runtime or regex triggers; deeper UI changes mean modifying its open-source code or installing a macOS mod.",
          ],
        },
        {
          text: [
            "**iTerm2 provides a full in-app automation stack.** Its ",
            { text: "Python API", href: itermDocs + "python-api/" },
            " runs daemon or one-shot scripts that react to focus changes, create tabs and panes, register custom status bar components and control tmux sessions. Without writing Python, ",
            {
              text: "Triggers",
              href: itermDocs + "documentation-triggers.html",
            },
            " match output with regular expressions to highlight matches, alert you or launch ",
            {
              text: "Coprocesses",
              href: itermDocs + "documentation-coprocesses.html",
            },
            ". If you want Git-tracked profiles without managing iTerm2\u2019s plist by hand, drop JSON files into ",
            {
              text: "Dynamic Profiles",
              href: itermDocs + "documentation-dynamic-profiles.html",
            },
            ", and install ",
            {
              text: "Shell Integration",
              href: itermDocs + "documentation-shell-integration.html",
            },
            " for bundled utilities such as imgcat, it2dl, it2ul and it2api.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "day-to-day-tradeoffs",
      heading: "Day-to-day tradeoffs: restarts, tmux and remote servers",
      blocks: [
        {
          text: [
            "**Restored layout is not the same as a live shell.** Setting window-save-state = always in Ghostty reopens your macOS windows, tabs and split geometry after a restart, but each pane starts a brand-new shell process; to keep long-running shells alive after closing Ghostty, run them inside tmux. iTerm2 runs shells behind a background iTermServer process under ",
            {
              text: "Session Restoration",
              href: itermDocs + "documentation-restoration.html",
            },
            ": when macOS System Settings > Desktop & Dock > Close windows when quitting an application is turned off and iTerm2 Settings > General > Startup uses the system window restoration setting, shells survive an abrupt UI crash (verified in our test) or a prompted app update (per iTerm2\u2019s docs). A normal Command+Q still ends running jobs by default unless you turn off that behavior in Settings > Advanced, and rebooting macOS always ends running jobs.",
          ],
        },
        {
          text: [
            "**Remote workflows split cleanly around tmux.** If you live inside remote tmux sessions, iTerm2\u2019s ",
            {
              text: "tmux integration (tmux -CC)",
              href: itermDocs + "documentation-tmux-integration.html",
            },
            " maps remote windows and panes directly into native macOS tabs, splits and scrollback with no prefix key. In Ghostty, you use standard tmux keys or native ",
            {
              text: "Ghostty split panes",
              href: "/apps/guides/ghostty-split-panes/",
            },
            ", and use ",
            {
              text: "Ghostty SSH integration",
              href: ghosttyDocs + "features/ssh",
            },
            " (ghostty +ssh or shell-integration-features = ssh-terminfo) when older Linux servers do not recognize xterm-ghostty.",
          ],
        },
      ],
    },
  ],
  prices:
    "Both Ghostty and iTerm2 are free and open source with no paid subscription. Ghostty is licensed under the MIT license; iTerm2 is licensed under the GPL and only incurs outside provider costs if you opt in to its bring-your-own-key AI features.",
  method: [
    [
      "Versions and machine. We verified Ghostty 1.4.0 and iTerm2 3.7.11 on December 29, 2026 on an Apple M4 Mac mini (16 GB memory, macOS 27.3 build 26C62), with recapture of four workflow clips and the matched Ghostty abrupt-exit check on an Apple Silicon Mac running macOS 26.6.2 (build 25G83). Feature rows and extension links were checked directly against Ghostty\u2019s CLI (+show-config, +list-actions, +list-themes), Ghostty\u2019s bundled Ghostty.sdef dictionary, iTerm2\u2019s Dynamic Profiles and Triggers, bundled shell utilities and both projects\u2019 official documentation.",
    ],
    [
      speedMethod +
        " An initial Ghostty Round 1 started before macOS finished resizing the window (98x38 instead of 128x47), so that start was discarded and Ghostty Round 1 was repeated with a 0.6 second settle delay so all 18 counted rows ran at 128x47. Because this alternate-screen stress test excludes scrollback, interactive latency and CJK GPU/fallback verification, these numbers are shown ungraded. ",
      { text: "See the full timing log and runs.csv.", href: evidence },
    ],
    [
      "Restart behavior. We tested both terminals under matched abrupt exit and normal quit. In Ghostty 1.4.0 with window-save-state = always, both a normal Command+Q (macOS 27.3) and an abrupt SIGKILL of the Ghostty process (macOS 26.6.2) ended the running shell process and opened a fresh shell on relaunch. In iTerm2 3.7.11 with default Session Restoration enabled, killing the UI process abruptly with SIGKILL left iTermServer-3.7.11 running and reattached the already-running shell when iTerm2 reopened, while a normal Command+Q closed it. Update-restart behavior, the macOS Close windows when quitting an application setting, the Settings > General > Startup policy, the Settings > Advanced Command+Q override and reboot termination follow iTerm2\u2019s official Session Restoration documentation.",
    ],
    [
      "Recordings, user feedback and development. All six clips were captured at matching 1280x800 scale on macOS using a synthetic local repository (harbor-cli) with no personal accounts or private files. Ghostty\u2019s 74-report user feedback sample carries over from its review; iTerm2\u2019s 42-report sample combines 38 Hacker News comments and 4 G2 reviews. ",
      { text: "See the community feedback log.", href: feedbackEvidence },
      " Active development charts compare 26 weeks of commits (June 29 to December 27, 2026) from ghostty-org/ghostty and gnachman/iTerm2.",
    ],
  ],
  related: [
    {
      name: "Ghostty review",
      path: "/apps/reviews/ghostty/",
      icon: "/store-preview/icons/ghostty.png",
    },
    {
      name: "How to split panes in Ghostty",
      path: "/apps/guides/ghostty-split-panes/",
      icon: "/store-preview/icons/ghostty.png",
    },
    {
      name: "What are the most popular Ghostty themes?",
      path: "/apps/guides/ghostty-themes/",
      icon: "/store-preview/icons/ghostty.png",
    },
  ],
};
