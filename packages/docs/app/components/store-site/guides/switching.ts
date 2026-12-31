import { fileGrade } from "../store-file-results";
import type { Compatibility, FileCell, FileResults, Inline } from "./types";

type App = { id: string; name: string };
type Setup = {
  /** The original’s short name, for the heading. */
  from: string;
  /** What switching means for the reader, first. */
  lead: string;
  /** What people bring, with a result for each app we have one for. */
  rows: {
    bring: string;
    results: Partial<Record<string, FileCell | undefined>>;
  }[];
  /** How we know. An app’s own notes only show on its pages. */
  checked: { app?: string; note: Inline[] }[];
  /** Apps whose own review already has a fuller table of results. */
  guideOnly?: string[];
  /** The grade counts saved files, so it can’t answer this question. */
  unlettered?: boolean;
};

type Status = Extract<FileCell, object>["status"];
const cell = (status: Status, text: string): FileCell => ({ status, text });
/** An untested item is a gap, never a zero and never “doesn’t apply”. */
const untested = cell("unknown", "Not tested");

const evidence =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/";
/** The template count behind the line under the grades, such as “16 of 19”. */
const templates = (app: string): FileCell | undefined => {
  const result = fileGrade("photoshop", app);
  return result?.total
    ? {
        status: "partial",
        text: `${result.passed} of ${result.total} looked right`,
      }
    : undefined;
};

/** What moves along from each original. A page without an entry here shows only its written answer. */
const setups: Partial<Record<string, Setup>> = {
  "claude-code": {
    from: "Claude Code",
    unlettered: true,
    lead: "**OpenCode doesn’t pick up Claude Code’s MCP servers.** Project instructions and a Claude plan can carry over, with limits.",
    rows: [
      {
        bring: "Open changes and worktrees",
        results: {
          opencode: cell("partial", "A worktree opened on its branch"),
        },
      },
      {
        bring: "Instructions in CLAUDE.md",
        results: {
          opencode: cell("partial", "Read when there’s no AGENTS.md"),
        },
      },
      {
        bring: "Models and providers",
        results: {
          opencode: cell("verified", "Claude plan through Claude Agent"),
        },
      },
      {
        bring: "MCP servers",
        results: { opencode: cell("missing", "Add them again") },
      },
    ],
    checked: [
      {
        note: [
          "On December 27, 2026, OpenCode 2.6.7 listed no MCP servers in a test project whose .mcp.json Claude Code picked up. It also opened a git worktree on its branch. We didn’t send a prompt, so we didn’t see it read the changed files or load instructions. Those answers come from OpenCode’s ",
          {
            text: "instructions",
            href: "https://opencode.ai/docs/rules/",
          },
          " and ",
          {
            text: "Claude Agent", // i18n-ignore: Product name.
            href: "https://opencode.ai/docs/claude-agent/",
          },
          " pages. Claude Agent mode doesn’t load CLAUDE.md, skills or MCP servers from Claude Code.",
        ],
      },
    ],
  },
  "vs-code": {
    from: "VS Code",
    lead: "**Settings, tasks and two extensions carried over to code-server in our test.** It was one small project, so check the extensions you depend on.",
    rows: [
      {
        bring: "Source files on your computer",
        results: {
          "code-server": cell("partial", "Open in Restricted Mode"),
        },
      },
      {
        bring: "Preferences",
        results: {
          "code-server": cell("verified", "Copied settings worked"),
        },
      },
      {
        bring: "Tasks",
        results: { "code-server": cell("verified", "Our task ran") },
      },
      {
        bring: "Keyboard shortcuts",
        results: {
          "code-server": cell("partial", "Loaded; keypress not confirmed"),
        },
      },
      {
        bring: "Extensions",
        results: {
          "code-server": cell("verified", "2 of 2 copied ones loaded"),
        },
      },
    ],
    checked: [
      {
        note: [
          "On December 27, 2026, we copied settings, shortcuts and the EditorConfig and Prettier extensions from VS Code 1.151.1 into code-server 4.151.0. The task stayed in its project folder. code-server installs new extensions from Open VSX, not Microsoft’s marketplace.",
        ],
      },
      {
        note: [
          "The version Get installs opens local source files in Restricted Mode, which blocks tasks until you trust the folder.",
        ],
      },
    ],
  },
  "google-chrome": {
    from: "Chrome",
    lead: "**Firefox, Brave and Zen imported our Chrome bookmarks.** Brave and Zen also brought our test history across. Firefox and Zen imported a saved test password.",
    rows: [
      {
        bring: "Bookmarks",
        results: {
          brave: cell("verified", "All arrived, with folders"),
          zen: cell("verified", "Both test bookmarks arrived"),
        },
      },
      {
        bring: "History",
        results: {
          brave: cell("verified", "All three pages arrived"),
          zen: cell("verified", "Both test pages arrived"),
        },
      },
      {
        bring: "Logins",
        results: {
          brave: cell("missing", "Not offered; use a file"),
          zen: cell("verified", "Our test password arrived"),
        },
      },
      {
        bring: "Extensions",
        results: {
          brave: cell("partial", "Web Store ones, per Brave’s code"),
          zen: cell("partial", "Dark Reader, after one more click"),
        },
      },
    ],
    checked: [
      {
        app: "zen",
        note: [
          "We imported made-up data from Chrome 159 into Zen 1.28b on a Mac. Both bookmarks, the history for both pages and one saved password arrived, after macOS asked twice for the Mac’s password. With the Dark Reader extension in Chrome, Zen then offered an Install Extensions button, and one click added it.",
        ],
      },
      {
        app: "brave",
        note: [
          "We imported made-up data from Chrome 159 into Brave 1.101.68. All three bookmarks arrived with their folders. History for the three pages we visited in Chrome arrived too. Passwords weren’t offered, and our unpacked test extensions didn’t move. Brave’s code imports Chrome Web Store extensions, which we didn’t try.",
        ],
      },
    ],
  },
  photoshop: {
    from: "Photoshop",
    lead: "**Some PSD designs lose texture, shine or shading in another editor.** Neither PhotoCraft nor Compositor matches every Photoshop effect.",
    rows: [
      {
        bring: "Photoshop templates",
        results: {
          photocraft: templates("PhotoCraft"),
          compositor: templates("Compositor"),
        },
      },
      {
        bring: "Moving or hiding one layer in them",
        results: {
          photocraft: cell("verified", "Kept, still editable"),
          compositor: cell("partial", "Kept, but less editable"),
        },
      },
      {
        bring: "32-bit PSDs",
        results: {
          photocraft: cell("partial", "Opened our small test file"),
          compositor: cell("missing", "Didn’t open"),
        },
      },
    ],
    guideOnly: ["compositor"],
    checked: [
      {
        app: "photocraft",
        note: [
          "**In PhotoCraft’s web edition (0.24.6), 12 of 22 small PSD samples matched Photoshop colors exactly.** Five more were within eight levels per color channel (17 of 22 within that range), excluding three 32-bit files and one with a different crop; these samples are separate from the templates. ",
          { text: "Results", href: evidence + "psd-import/README.md" },
        ],
      },
      {
        app: "photocraft",
        note: [
          "**A file can look different in PhotoCraft and still look right back in Photoshop.** All 23 eight-bit samples matched the originals exactly back in Photoshop. We added only an empty layer in the web edition. All 26 files reopened with that layer, the same dimensions, color depth and layer types. ",
          {
            text: "Files back in Photoshop", // i18n-ignore: English comparison guides and reviews.
            href: evidence + "psd-import/handoff/README.md",
          },
        ],
      },
    ],
  },
};
const found = "More about what carries over";

const cellText = (cell: FileCell) =>
  String(typeof cell === "object" ? cell.text : cell);

/** A written table row as a sentence, without its marks. */
function rowText(
  { rowLabel, columns }: FileResults,
  row: FileResults["rows"][number],
) {
  const cells = (row.note ? [row.note] : (row.cells ?? [])).map((cell, i) => {
    const text = cellText(cell).replace(/\.$/, "") + ".";
    return typeof cell === "object" && !rowLabel
      ? columns[i] + ": " + text
      : text;
  });
  return "**" + row.app + ".** " + cells.join(" ");
}

const listed = (names: string[]) =>
  names.length < 2
    ? names.join("")
    : names.slice(0, -1).join(", ") + " or " + names.at(-1);

/**
 * The Compatibility answer for people who switch, or nothing for a page we
 * have no results for. It replaces what the page says about the same apps, and
 * that goes into the notes below the table. `apps` is in the page’s order.
 */
export function switchingFor(
  slug: string | undefined,
  apps: readonly App[],
  written?: Pick<Compatibility, "table" | "body" | "evidence">,
) {
  const setup = slug === undefined ? undefined : setups[slug];
  const covered = apps.filter(({ id }) =>
    setup?.rows.some(({ results }) => results[id] !== undefined),
  );
  if (!setup || covered.every(({ id }) => setup.guideOnly?.includes(id)))
    return;
  // As the written tables have them, “Brave” and not “Brave Browser”.
  const names = covered.map(({ name }) => name.replace(/ Browser$/, ""));
  const old = written?.table;
  const stays = (row: FileResults["rows"][number]) =>
    !old?.rowLabel && !names.includes(row.app);
  const rest = old?.rows.filter(stays) ?? [];
  const before = [
    old?.takeaway,
    ...(old
      ? old.rows.filter((row) => !stays(row)).map((row) => rowText(old, row))
      : []),
    old?.caption,
    ...(written?.body.split("\n\n") ?? []),
  ].flatMap((text): Inline[][] => (text ? [[text]] : []));
  return {
    from: setup.from,
    names,
    heading: `What can I bring with me from ${setup.from} to ${listed(names)}?`, // i18n-ignore: English comparison guides and reviews.
    table: {
      rowLabel: "What you bring", // i18n-ignore: English comparison guides and reviews.
      takeaway: setup.lead,
      columns: names,
      rows: setup.rows
        .filter(({ results }) => covered.some(({ id }) => results[id]))
        .map(({ bring, results }) => ({
          app: bring,
          cells: covered.map(({ id }) => results[id] ?? untested),
        })),
    } satisfies FileResults,
    unlettered: setup.unlettered,
    /** The page’s other apps, as they were. */
    rest: old && rest.length ? { columns: old.columns, rows: rest } : undefined,
    notes: [
      ...setup.checked
        .filter(({ app }) => !app || covered.some(({ id }) => id === app))
        .map(({ note }) => note),
      ...(before.length ? [[found] as Inline[], ...before] : []),
      ...(written
        ? [[{ text: written.evidence.label, href: written.evidence.href }]]
        : []),
    ],
  };
}
export type Switching = NonNullable<ReturnType<typeof switchingFor>>;

/** A note with its links written out, so one label covers the whole note. */
export const noteSource = (parts: readonly Inline[]) =>
  parts
    .map((part) =>
      typeof part === "string" ? part : `[${part.text}](${part.href})`,
    )
    .join("");

/** The English a page’s switching table can show, for looking up its labels. */
export function switchingCopy(slug: string | undefined) {
  const setup = slug === undefined ? undefined : setups[slug];
  if (!setup) return [];
  return [
    "What you bring", // i18n-ignore: English label key.
    found,
    setup.lead,
    cellText(untested),
    ...setup.rows.flatMap(({ bring, results }) => [
      bring,
      ...Object.values(results).flatMap((cell) =>
        cell ? [cellText(cell)] : [],
      ),
    ]),
    ...setup.checked.map(({ note }) => noteSource(note)),
  ];
}
