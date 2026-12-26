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
};

type Status = Extract<FileCell, object>["status"];
const cell = (status: Status, text: string): FileCell => ({ status, text });
/** An untested item is a gap, never a zero and never “doesn’t apply”. */
const untested = cell("unknown", "Not tested");
const allUntested = (apps: string[], items: string[]) =>
  items.map((bring) => ({
    bring,
    results: Object.fromEntries(apps.map((id) => [id, untested])),
  }));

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
    lead: "**Keep your existing setup** until you’ve checked that your project instructions, model choices and connected tools work in the new app.",
    rows: allUntested(
      ["opencode"],
      [
        "Open changes and worktrees",
        "Instructions in CLAUDE.md",
        "Models and providers",
        "MCP servers",
      ],
    ),
    checked: [],
  },
  "vs-code": {
    from: "VS Code",
    lead: "**Check your shortcuts, tasks and extensions before you switch.** Opening your files doesn’t tell you whether your setup will carry over.",
    rows: [
      {
        bring: "Source files on your computer",
        results: {
          "code-server": cell("partial", "Open in Restricted Mode"),
        },
      },
      ...allUntested(
        ["code-server"],
        ["Preferences", "Tasks", "Keyboard shortcuts", "Extensions"],
      ),
    ],
    checked: [
      {
        note: [
          "The version Get installs, code-server 4.150.0 in Agent-Native 0.2.2050, opened local source files in Restricted Mode. An extension listed in Open VSX isn’t proof that it works.",
        ],
      },
    ],
  },
  "google-chrome": {
    from: "Chrome",
    lead: "**Keep Chrome until everything you need works in the new browser.** We haven’t verified a full profile move.",
    rows: allUntested(
      ["brave", "zen"],
      ["Bookmarks", "History", "Logins", "Extensions"],
    ),
    checked: [
      {
        app: "brave",
        note: [
          "Brave’s guides say it imports Chrome bookmarks and you can install extensions from the Chrome Web Store. We haven’t tested the import. We haven’t checked whether installed extensions or their settings transfer.",
        ],
      },
    ],
  },
  photoshop: {
    from: "Photoshop",
    lead: "**Keep your original PSDs.** Some designs lose texture, shine or shading when they open in another editor.",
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
          photocraft: cell("unknown", "Couldn’t compare"),
          compositor: cell("missing", "Didn’t open"),
        },
      },
    ],
    guideOnly: ["compositor"],
    checked: [
      {
        app: "photocraft",
        note: [
          "**Check the colors when you open a PSD.** In PhotoCraft’s web edition (0.24.6), 12 small samples matched Photoshop exactly and five more were within eight levels per color channel. That’s 17 of 22 we could compare. We excluded three 32-bit files and one with a different crop. These samples are separate from the templates. ",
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
