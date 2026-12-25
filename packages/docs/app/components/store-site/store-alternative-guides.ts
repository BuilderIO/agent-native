import { appsGuides } from "./store-switch-apps";
import { artsGuides } from "./store-switch-arts";
import { docsGuides } from "./store-switch-docs";
import { appsTables } from "./store-tables-apps";
import { artsTables } from "./store-tables-arts";
import { docsTables } from "./store-tables-docs";
// English editorial guides. The Store supplies names, images and actions separately.
type Matrix<T extends string[]> = {
  columns: readonly [...T];
  rows: readonly (readonly [string, ...T])[];
};
export type Reading = {
  lead: string;
  takeaway?: string;
  perspective?: {
    heading: string;
    text: string;
    source?: { label: string; url: string };
  };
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
  comparison?:
    | Matrix<[string, string]>
    | Matrix<[string, string, string]>
    | Matrix<[string, string, string, string]>;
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
    lead: "Zen can import Spaces and pinned tabs directly from an Arc profile on Mac or Windows. If all you have is Arc Data Export.md, you can rebuild your sidebar one Space at a time. Arc for Mac and Windows stopped working on December 22, 2026, so keep it installed until your tabs are safe.",
    options: {
      zen: {
        fit: "Bring your Arc Spaces into a Firefox-based browser with vertical tabs.",
        detail:
          "Try Zen’s built-in Glance for the links you used to open in Arc’s Peek. In a regular tab, hold Shift and click a link to preview it over the current page. If you miss Arc’s tab cleanup, the optional Archive idle tabs mod lets you clear old tabs in one pass and restore them later. Use Snooze tabs for a page you want back tomorrow.",
      },
    },
    notes: [
      {
        title: "Save a copy of your sidebar", // i18n-ignore: English editorial edition only.
        detail:
          "Arc for Mac and Windows stopped working on December 22, 2026, and every Arc account was deactivated. Its maker says the app still opens to a signed-out screen where you can export your data as a list of links. Do that before you remove Arc, and keep the file private. We haven’t tested the export since the shutdown.",
        label: "What Arc’s maker says still works", // i18n-ignore: English editorial edition only.
        url: "https://arc.net/",
      },
      {
        title: "Import from the original computer", // i18n-ignore: English editorial edition only.
        detail:
          "On Mac, open Settings → General → Import Data in Zen and choose Arc. Select a profile or All profiles, then choose Spaces and pinned tabs. Check Essentials for Favorites and look for overflow among the pins. Split views arrive as separate tabs. Compare nested folders with your saved links before removing Arc. We haven’t tested this import since Arc shut down.",
        label: "How Zen imports Arc profiles", // i18n-ignore: English editorial edition only.
        url: "https://github.com/zen-browser/desktop/blob/1.26b/src/zen/migration/ZenProfileMigrators.sys.mjs#L89-L96",
      },
      {
        title: "If you only have the Markdown file", // i18n-ignore: English editorial edition only.
        detail:
          "Zen’s sidebar importer needs the local Arc profile. If you have only a list of links, open Arc Data Export.md in a text editor. For each Space you want to keep, create a workspace in Zen’s sidebar. Open the links you use daily and pin those tabs. For a folder of reference links, open them together, select the tabs, right-click and choose “Bookmark Tabs…” to save them as a group.",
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
    lead: "Google Photos takes care of storing your pictures. Immich gives you a similar timeline, but you decide where the originals live.",
    takeaway:
      "We’d pick **Immich for a private archive**. Phone uploads require your own server. For **hands-off backup**, we’d keep Google Photos.",
    perspective: {
      heading: "Sharing photos with family", // i18n-ignore: English editorial edition only.
      text: "A private archive is useful even if everyone still shares pictures in Google Photos. When Robert Triggs wrote about his move to Immich, he still used Google Photos for quick edits and sharing. **Try a small local album first.** Check dates, play a video and compare the album with the original.", // i18n-ignore: English editorial edition only.
      source: {
        label: "Robert Triggs on moving his library to Immich", // i18n-ignore: English editorial edition only.
        url: "https://www.androidauthority.com/google-photos-vs-immich-3628122/",
      },
    },
    comparison: {
      columns: ["Immich", "Google Photos"],
      rows: [
        [
          "Photo storage",
          "A private library on this Linux x64 computer",
          "Cloud storage tied to your Google account",
        ],
        [
          "Phone backup",
          "Phone backup requires a separate Immich server that your phone can reach",
          "Turn on backup in the Google Photos app",
        ],
        [
          "Move a Google Photos album",
          "Extract the Takeout archives. Upload the media and recreate the album by hand. Keep the JSON files with the originals.",
          "Use Google Takeout to export the photos and save every ZIP.",
        ],
        [
          "Maintenance",
          "You manage updates and backup copies",
          "Google runs the service",
        ],
        [
          "Customization",
          "Edit the open-source app or add mods",
          "Choose from built-in settings",
        ],
      ],
    },
    options: {
      immich: {
        fit: "Browse photos and videos stored on your computer.",
        detail:
          "The Agent-Native version runs on Linux x64 with Docker. Upload copies of photos and videos to browse them locally. Keep the originals and a separate backup.",
      },
    },
    notes: [
      {
        title: "Which dates will carry over?", // i18n-ignore: English editorial edition only.
        detail:
          "A photo can contain its original capture time while Google saves additional details in a separate JSON file. Immich’s regular uploader won’t apply those JSON files. Check a few edited dates before moving the rest.",
        label: "Google’s export instructions", // i18n-ignore: English editorial edition only.
        url: "https://support.google.com/accounts/answer/3024190?hl=en",
      },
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
    lead: "Miro combines a shared whiteboard with tools for running workshops. Excalidraw gives you a canvas to **sketch on together**. Mermaid Live Editor turns **text into diagrams** you can keep alongside your code.",
    takeaway:
      "Choose **Excalidraw for live sketching** or **Mermaid for diagrams in docs**. Keep **Miro for facilitated workshops**.",
    options: {
      excalidraw: {
        fit: "Sketch with teammates and move ideas around by hand.",
        detail:
          "Excalidraw is a **collaborative whiteboard with a hand-drawn look**. Teams can sketch freely, move sticky notes and connect shapes with arrows that follow as the board changes. It’s a natural fit for brainstorming. Miro has the edge when a facilitator needs to run a timed vote.",
      },
      mermaid: {
        fit: "Keep a process diagram up to date alongside your docs.",
        detail:
          "Mermaid Live Editor turns **plain text into diagrams**. It draws flowcharts, sequences and timelines as you type, so a team can keep the diagram in the same Git repository as its documentation. The trade-off is layout control. Mermaid decides where the boxes go.",
      },
    },
    notes: [],
  },
  lucidchart: {
    lead: "If your team edits a diagram together on one canvas, Lucidchart still makes sense. If the diagram belongs in a README, a database migration or a generated map, start with the file you need to share.",
    takeaway:
      "Use **Mermaid for diagrams in docs**, **drawDB for databases** or **Graphviz for networks**.",
    perspective: {
      heading: "One checkout, three different diagrams", // i18n-ignore: English editorial edition only.
      text: "Imagine a customer places an order for the last item in stock. Mermaid can show **which step happens first**. drawDB can show **where the order is stored**. Graphviz can show **which services depend on inventory**. If the team wants to move all three views around on a single canvas, we’d stay in Lucidchart.", // i18n-ignore: English editorial edition only.
    },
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
    lead: "FilmCraft is a free, open-source video editor with precise control over zooms. We changed a caption without disturbing the zooms in a screen recording. **CapCut can caption speech automatically** if you don’t already have a subtitle file.",
    takeaway:
      "Pick **FilmCraft for control over the timeline**. If you trim clips, add automatic captions and post from your phone, **CapCut keeps that workflow on your phone**.",
    perspective: {
      heading: "Where the editing time goes", // i18n-ignore: English editorial edition only.
      text: "For a talking-head clip, we’d start in CapCut. Correcting a rough transcript is usually quicker than timing every line yourself. A software tutorial changes the calculation. In our FilmCraft edit, **each zoom stayed editable**. We could linger on a menu long enough to read it without recording the demo again.", // i18n-ignore: English editorial edition only.
      source: {
        label: "How keyframes work in CapCut", // i18n-ignore: English editorial edition only.
        url: "https://www.capcut.com/resource/how-to-add-keyframes-in-capcut",
      },
    },
    comparison: {
      columns: ["FilmCraft", "CapCut"],
      rows: [
        [
          "Best for",
          "Cutting interviews and screen recordings on a desktop",
          "Making short videos on a phone or computer",
        ],
        [
          "Zoom effects",
          "Turn recorded clicks into editable zooms with a mod",
          "Set the start and end of a zoom with keyframes",
        ],
        [
          "Captions",
          "Embed timed captions or export a separate subtitle file",
          "Generate captions from speech and edit the wording",
        ],
        [
          "Customization",
          "Change the source or add your own editing tools",
          "Work with the built-in controls and templates",
        ],
      ],
    },
    options: {
      filmcraft: {
        fit: "Edit a screen recording on your desktop.",
        detail:
          "In a software tutorial, the button you click can be tiny on a phone. FilmCraft’s Zoom clicks mod lets you draw attention to it without cutting away from the recording. It turns **click data from your recorder** into zooms you can adjust on the timeline. Without that click history, you’ll need to place the zooms yourself.",
        illustration: {
          mod: "filmcraft-zoom-clicks",
          alt: "FilmCraft zoomed in on a Save button in a screen recording, beside the keyframes from Zoom clicks.",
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
          "Yes. We exported MP4 and MOV files from FilmCraft 0.21.1 for Mac without signing in or paying. Our earlier test of the original web release produced MOV files but failed to export MP4. We haven’t tested the packaged Agent-Native version.",
        label: "FilmCraft caption and export checks", // i18n-ignore: English editorial edition only.
        url: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/media/README.md#filmcraft-0211",
      },
    ],
  },
};

const tables: Partial<Record<string, Reading["comparison"]>> = {
  ...appsTables,
  ...artsTables,
  ...docsTables,
  lucidchart: {
    columns: ["Lucidchart", "Mermaid Live Editor", "drawDB", "Graphviz Online"],
    rows: [
      [
        "Best use",
        "Review diagrams with a team",
        "Explain a sequence of events",
        "Design a database schema",
        "Explore a network of dependencies",
      ],
      [
        "How you edit",
        "Move shapes on a shared canvas",
        "Change a line of Mermaid text",
        "Connect columns on a canvas",
        "Describe connections in DOT",
      ],
      [
        "What to share",
        "A link to the editable document",
        "Diagram source alongside the README",
        "SQL for the database team",
        "A graph a script can regenerate",
      ],
    ],
  },
  pixelmator: {
    columns: ["Compositor", "PhotoCraft", "LightCraft"],
    rows: [
      [
        "Best use",
        "Arrange finished images",
        "Retouch a single image",
        "Develop a shoot",
      ],
      [
        "Starting point",
        "An 8-bit RGB PSD. Check the conversion report for layers turned into pixels.",
        "A layered PSD exported from Pixelmator Pro.",
        "A folder of photos. For RAW files, use LightCraft’s Mac app.",
      ],
      [
        "Check before switching",
        "Reopen the .comp file and double-click the text. Check the words on the canvas, since the layer name can be out of date.",
        "Reopen the .pcraft file and paint another stroke on the mask. Disable the mask and check the exported PNG.",
        "Does the exported color match your reference?",
      ],
    ],
  },
};
export function alternativeGuide(slug: string): Reading | undefined {
  const guide = guides[slug];
  const comparison = tables[slug];
  return guide && comparison ? { ...guide, comparison } : guide;
}
