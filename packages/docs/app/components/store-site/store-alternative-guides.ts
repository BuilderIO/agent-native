import { appsGuides } from "./store-switch-apps";
import { artsGuides } from "./store-switch-arts";
import { docsGuides } from "./store-switch-docs";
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
  comparison?: Matrix<[string, string]> | Matrix<[string, string, string]>;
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
    lead: "Google Photos takes care of storing your pictures. Immich gives you a similar timeline, but you decide where the originals live.",
    takeaway:
      "We’d pick **Immich for a private archive**. Phone uploads require your own server. For **hands-off backup**, we’d keep Google Photos.",
    perspective: {
      heading: "Would you still use both?", // i18n-ignore: English editorial edition only.
      text: "We would, at least through the first family trip. A private archive is useful even if everyone still shares pictures in Google Photos. When Robert Triggs wrote about his move to Immich, he still used Google Photos for quick edits and sharing. **Try one shared album first** and see whether everyone can contribute without asking you for help.", // i18n-ignore: English editorial edition only.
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
          "Your own computer or server",
          "Cloud storage tied to your Google account",
        ],
        [
          "Phone backup",
          "Connect the Immich mobile app to your own server",
          "Turn on backup in the Google Photos app",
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
          "The local library in Agent-Native runs on Linux computers (x64). It’s a good place to browse a collection you already have. For new pictures to arrive automatically, connect the Immich phone app to your own server.",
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
    lead: "Miro brings brainstorming, diagramming and group decisions onto one board. If you mostly draw diagrams, two free, open-source tools cover different parts of that work.",
    takeaway:
      "Choose **Excalidraw for live sketching** or **Mermaid for diagrams in docs**. Keep **Miro for facilitated workshops**.",
    perspective: {
      heading: "Who changes the diagram after the meeting?", // i18n-ignore: English editorial edition only.
      text: "We’d start a planning session in Excalidraw. When someone asks “What if legal says no?”, they can sketch the return path while everyone is still talking. But if that approval process belongs in a handbook, we’d put the final version in Mermaid. **The next change can travel with the document** instead of leaving an outdated screenshot behind.", // i18n-ignore: English editorial edition only.
    },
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
          "While the process is still taking shape, draw the steps together in Excalidraw. Anyone can move a box or sketch a second route. **Save the editable .excalidraw file** alongside the image you share. The image alone may leave the next person redrawing the board.",
      },
      mermaid: {
        fit: "Keep a process diagram up to date alongside your docs.",
        detail:
          "Once the process is agreed, save the steps as Mermaid text. Paste this example into the editor, then change Review to Legal review. **The layout adjusts for you.** That makes revisions easy to track in Git, but you give up control over exactly where each box sits.",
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
    lead: "Lucidchart handles many kinds of diagrams. These three free editors each specialize in one kind of work.",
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
    lead: "FilmCraft is a free, open-source desktop video editor. It’s a good fit for cutting an interview or zooming in on a screen recording.",
    takeaway:
      "Pick **FilmCraft for control over the timeline**. If you trim clips, add automatic captions and post from your phone, **CapCut is quicker**.",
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
          "Yes. FilmCraft is free, and our exported tutorial had no watermark. The web version we tried exported MOV but failed on MP4. If you need an MP4, check a short export in your version before cutting the full video.",
        label: "FilmCraft’s MP4 export issue", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/filmcraft/pull/4636",
      },
    ],
  },
};

export function alternativeGuide(slug: string) {
  return guides[slug];
}
