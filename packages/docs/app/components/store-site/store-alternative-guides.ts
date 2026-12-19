import { appsGuides } from "./store-switch-apps";
import { artsGuides } from "./store-switch-arts";
import { docsGuides } from "./store-switch-docs";
// English editorial guides. The Store supplies names, images and actions separately.
export type Reading = {
  lead: string;
  options: Partial<
    Record<
      string,
      {
        fit: string;
        detail: string;
        example?: string;
        illustration?: { mod: string; alt: string };
      }
    >
  >;
  comparison?: {
    columns: readonly [string, string, string];
    rows: readonly (readonly [string, string, string, string])[];
  };
  notes: readonly {
    title: string;
    detail: string;
    label: string;
    url: string;
  }[];
};

const guides: Partial<Record<string, Reading>> = {
  ...docsGuides,
  ...appsGuides,
  ...artsGuides,
  arc: {
    lead: "Zen can import Spaces and pinned tabs directly from an Arc profile on Mac or Windows. If all you have is Arc Data Export.md, you can rebuild your sidebar one Space at a time. Both routes work without mods.",
    options: {
      zen: {
        fit: "Bring your Arc Spaces into a Firefox-based browser with vertical tabs.",
        detail:
          "Try Zen’s built-in Glance for the links you used to open in Arc’s Peek. In a regular tab, hold Alt (Option on Mac) and click a link to preview it over the current page. If you miss Arc’s tab cleanup, the optional Archive idle tabs mod lets you clear old tabs in one pass and restore them later. Use Snooze tabs for a page you want back tomorrow.",
      },
    },
    notes: [
      {
        title: "Save a copy of your sidebar", // i18n-ignore: English editorial edition only.
        detail:
          "Arc set December 22, 2026 as its shutdown date. If Arc still opens, go to Settings → Advanced → Export Data. Keep Arc Data Export.md private. On Mac, save your Easels separately under Window → View Library → Easels → Export All Easels. Arc can’t export Boosts.",
        label: "Arc’s export instructions", // i18n-ignore: English editorial edition only.
        url: "https://resources.arc.net/hc/en-us/articles/25583851606039-How-Do-I-Export-My-Data-from-Arc",
      },
      {
        title: "Import from the original computer", // i18n-ignore: English editorial edition only.
        detail:
          "Search Zen’s settings for “Import Data” and choose Arc. Pick a profile if prompted, then select “Spaces and pinned tabs” to bring over your sidebar. Look for your Favorites in Zen’s Essentials. Check one folder against your saved links before removing Arc.",
        label: "How Zen imports Arc profiles", // i18n-ignore: English editorial edition only.
        url: "https://github.com/zen-browser/desktop/blob/1.26b/src/zen/migration/ZenProfileMigrators.sys.mjs#L89-L96",
      },
      {
        title: "If you only have the Markdown file", // i18n-ignore: English editorial edition only.
        detail:
          "The Markdown export is a list of links. Open Arc Data Export.md in a text editor. For each Space you want to keep, create a workspace in Zen’s sidebar. Open the links you use daily and pin those tabs. For a folder of reference links, open them together, select the tabs, right-click and choose “Bookmark Tabs…” to save them as a group.",
        label: "Bookmark a group of tabs in Zen", // i18n-ignore: English editorial edition only.
        url: "https://docs.zen-browser.app/user-manual/bookmarks",
      },
      {
        title: "Check work and personal logins", // i18n-ignore: English editorial edition only.
        detail:
          "If you used two Arc profiles, open the same site in both Zen workspaces. Check the account menu in each. If both show the same login, assign a different default container to each workspace and open the site in fresh tabs. Containers separate cookies. History and extensions are still shared.",
        label: "Zen workspaces and containers", // i18n-ignore: English editorial edition only.
        url: "https://docs.zen-browser.app/user-manual/workspaces",
      },
    ],
  },
  "google-photos": {
    lead: "Immich lets you keep your photos on hardware you control. Agent-Native offers a local library for Linux x64. If your family relies on automatic phone backups and shared albums, keep Google Photos until you’ve set up and tested both.",
    options: {
      immich: {
        fit: "Browse a private timeline on Linux x64.",
        detail:
          "The Agent-Native version of Immich keeps a local library on Linux x64. Try an album with a video, an edited photo and a picture from another time zone. Check that the timeline puts them in the right order, then open the originals. A local timeline alone doesn’t replace automatic phone backup.",
      },
    },
    notes: [
      {
        title: "Already organized in folders?", // i18n-ignore: English editorial edition only.
        detail:
          "Try digiKam if you want to manage files on a Mac, Windows or Linux computer. You can browse and tag photos on disk without setting up a photo server.",
        label: "Explore digiKam", // i18n-ignore: English editorial edition only.
        url: "https://www.digikam.org/about/",
      },
      {
        title: "What would you need to restore?", // i18n-ignore: English editorial edition only.
        detail:
          "For a self-hosted Immich server, back up the original media and the database that records albums and other metadata. Test a restore before deleting anything from Google Photos.",
        label: "Immich’s backup guide", // i18n-ignore: English editorial edition only.
        url: "https://docs.immich.app/administration/backup-and-restore/",
      },
    ],
  },
  miro: {
    lead: "What do you use Miro for? Choose Excalidraw to sketch on a shared canvas or Mermaid Live Editor to keep diagrams in your docs. If you run workshops with voting and timers, Miro still has the edge.",
    comparison: {
      columns: ["Miro", "Excalidraw", "Mermaid Live Editor"],
      rows: [
        [
          "Best for",
          "**Facilitating workshops** with a group",
          "**Sketching together** as ideas change",
          "**Documenting a process** alongside code",
        ],
        [
          "Editing a diagram",
          "Arrange shapes and sticky notes by hand",
          "Draw freehand or drag shapes into place",
          "Edit text and let Mermaid lay out the diagram",
        ],
        [
          "Working together",
          "Share a board and leave comments",
          "Invite others to a live drawing session",
          "Share a link or review changes in Git",
        ],
        [
          "Team voting",
          "Built in on paid and Education plans",
          "Mark choices by hand",
          "Use a separate polling tool",
        ],
        [
          "Customize the source",
          "No. Extend Miro through its API",
          "**Yes.** Edit the drawing tools or add a mod",
          "**Yes.** Change the editor or add a mod",
        ],
      ],
    },
    options: {
      excalidraw: {
        fit: "Sketch with teammates and move ideas around by hand.",
        detail:
          "While the process is still taking shape, draw the steps together in Excalidraw. Anyone can move a box or sketch a second route. Save the editable .excalidraw file alongside the image you share. The image alone may leave the next person redrawing the board.",
      },
      mermaid: {
        fit: "Keep a process diagram up to date alongside your docs.",
        detail:
          "Once the process is agreed, save the steps as Mermaid text. Paste this example into the editor, then change Review to Legal review. The layout adjusts for you. That makes revisions easy to track in Git, but you give up control over exactly where each box sits.",
        example:
          "flowchart LR\n  Draft --> Review --> Publish\n  Review --> Draft",
      },
    },
    notes: [
      {
        title: "Moving an existing board", // i18n-ignore: English editorial edition only.
        detail:
          "Keep the original board if you need its comment history. A PDF preserves the layout and a CSV gives you the sticky-note text. Neither gives you an editable copy of the board in the new tool.",
        label: "Miro’s export options", // i18n-ignore: English editorial edition only.
        url: "https://help.miro.com/hc/en-us/articles/360017572754-How-to-export-your-board",
      },
      {
        title: "For a team retrospective", // i18n-ignore: English editorial edition only.
        detail:
          "Drawing dots beside ideas in Excalidraw works for an informal show of hands. If votes need to stay private until everyone finishes, Miro can collect them on the board and reveal the results together.",
        label: "How voting works in Miro", // i18n-ignore: English editorial edition only.
        url: "https://help.miro.com/hc/en-us/articles/360017572274-Voting",
      },
    ],
  },
  lucidchart: {
    lead: "Start with the file your teammate needs to edit. A flowchart in a README, a database schema and a dependency graph each call for a different tool.",
    options: {
      mermaid: {
        fit: "Write a flowchart or sequence diagram in a document.",
        detail:
          "Paste this example into Mermaid Live Editor. Change the reply from Order number to Out of stock and the diagram updates. Keep the text with your documentation so reviewers can see which step changed. The editor chooses the spacing.",
        example:
          "sequenceDiagram\n  Shop->>Stock: Reserve item\n  Stock-->>Shop: Order number",
      },
      drawdb: {
        fit: "Model tables and relationships, then inspect the SQL.",
        detail:
          "Add Customers and Orders, connect the customer ID to each order and inspect the generated SQL. This is useful when a developer needs the keys and column types behind the picture. It’s a narrower choice for someone mapping the checkout flow.",
      },
      graphviz: {
        fit: "Map dependencies from a list of connections.",
        detail:
          "Paste these dependencies into Graphviz Online. Add another service pointing to Stock and let the layout engine route the edges. This works well when your connections come from a script. Use a canvas editor if you need to position each shape by hand.",
        example: "digraph {\n  Shop -> Stock;\n  Shop -> Payments;\n}",
      },
    },
    notes: [
      {
        title: "When to keep Lucidchart", // i18n-ignore: English editorial edition only.
        detail:
          "If reviewers still edit the original document, keep it available. A PNG preserves the appearance but loses the relationships between shapes. If you need those connections, try a Visio export and check the result in a compatible editor. Recreate one branch and check that a teammate can change it before committing to a switch.",
        label: "Lucid’s export formats", // i18n-ignore: English editorial edition only.
        url: "https://help.lucid.co/hc/en-us/articles/16324571257492-Export-or-print-a-Lucid-document",
      },
    ],
  },
  capcut: {
    lead: "FilmCraft is a free, open-source video editor for desktop. It’s a good fit for cutting an interview or zooming in on a screen recording. If you mostly trim clips on your phone, add automatic captions and post them, CapCut is the easier choice.",
    options: {
      filmcraft: {
        fit: "Edit a screen recording on your desktop.",
        detail:
          "In a software tutorial, the button you click can be tiny on a phone. FilmCraft’s Zoom clicks mod lets you draw attention to it without cutting away from the recording. If your recorder saved where and when you clicked, you can use that list to create zooms and adjust them on the timeline. A video alone won’t tell the mod where you clicked.",
        illustration: {
          mod: "filmcraft-zoom-clicks",
          alt: "FilmCraft’s Zoom clicks panel shows the path between clicks in a screen recording.",
        },
      },
    },
    notes: [
      {
        title: "How do you add captions?", // i18n-ignore: English editorial edition only.
        detail:
          "CapCut can turn speech into a first draft of your subtitles. If you already have the words timed, FilmCraft gives you a choice. Make the captions part of the picture for a muted social feed, or save them separately so viewers can turn them off.",
        label: "How CapCut generates captions", // i18n-ignore: English editorial edition only.
        url: "https://www.capcut.com/help/how-to-recognise-subtitles",
      },
      {
        title: "Can you export for free?", // i18n-ignore: English editorial edition only.
        detail:
          "We exported a captioned tutorial from a local build of FilmCraft with the MP4 fix applied without signing in or paying. There was no visible watermark. If you need an MP4, try a short clip first. The web release we tried could export MOV, but its MP4 encoder failed.",
        label: "Follow the MP4 fix", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/filmcraft/pull/4636",
      },
    ],
  },
};

export function alternativeGuide(slug: string) {
  return guides[slug];
}
