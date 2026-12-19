// English editorial guides. The Store supplies names, images and actions separately.
type Reading = {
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
  notes: readonly {
    title: string;
    detail: string;
    label: string;
    url: string;
  }[];
};

const guides: Partial<Record<string, Reading>> = {
  arc: {
    lead: "Arc announced a December 22, 2026 shutdown. If you have an export, check which Spaces and folders it contains before deciding how to rebuild your sidebar.",
    options: {
      zen: {
        fit: "Organize open tabs by project in a Firefox-based browser.",
        detail:
          "Start with one Space from your export. Create a Zen workspace, open its most important links and pin the ones you use every day. Switch workspaces and restart the browser to check what stays visible. Test a site that depends on a Chrome extension before moving your other projects.",
      },
    },
    notes: [
      {
        title: "What the export contains", // i18n-ignore: English editorial edition only.
        detail:
          "While Arc is accessible, use Settings → Advanced → Export Spaces and tabs. Arc Data Export.md lists links by Space. Keep that file somewhere private. Save Easels separately. Arc says Boosts can’t be exported.",
        label: "Arc’s export instructions", // i18n-ignore: English editorial edition only.
        url: "https://resources.arc.net/hc/en-us/articles/25583851606039-How-Do-I-Export-My-Data-from-Arc",
      },
      {
        title: "If keeping your sidebar matters most", // i18n-ignore: English editorial edition only.
        detail:
          "Dia offers a direct import of Spaces, Favorites, pinned tabs and folders from Arc. If you still have the original browser data, check that route before rebuilding your setup from a Markdown file.",
        label: "Moving from Arc to Dia", // i18n-ignore: English editorial edition only.
        url: "https://resources.arc.net/hc/en-us/articles/44413129117591-Move-from-Arc-to-Dia",
      },
    ],
  },
  "google-photos": {
    lead: "If your family relies on shared albums, test how they’ll open new photos before moving the library. For a personal archive, start with where you want to keep the originals.",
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
    lead: "Do you need a shared canvas, a diagram you can revise in Git or a place to run a vote? Each calls for a different tool.",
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
        title: "Running a timed vote?", // i18n-ignore: English editorial edition only.
        detail:
          "For a retrospective, try Puter Whiteboard. People can write notes privately, reveal them together and vote on what to discuss. It runs in the browser outside Agent-Native.",
        label: "Puter Whiteboard", // i18n-ignore: English editorial edition only.
        url: "https://whiteboard.puter.com/",
      },
      {
        title: "Before you move a board", // i18n-ignore: English editorial edition only.
        detail:
          "Keep Miro if your team needs to revisit comments on the original board. Export a PDF for the layout and a CSV for the sticky-note text. Try rebuilding one frame and ask a teammate to edit it before moving the rest.",
        label: "Miro’s export options", // i18n-ignore: English editorial edition only.
        url: "https://help.miro.com/hc/en-us/articles/360017572754-How-to-export-your-board",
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
    lead: "FilmCraft can zoom in on each click in a screen tutorial and export captions separately. Its Zoom clicks mod takes a list of click times and positions, so it works best if your recorder saves those alongside the video. If you deliver H.264 MP4 files, check the export before you switch.",
    options: {
      filmcraft: {
        fit: "Zoom in on each step of a screen recording.",
        detail:
          "Select an unlocked four-second clip without Scale or Position keyframes. With the Zoom clicks mod installed, open Timeline → Zoom clicks. The screenshot shows three clicks. For a two-click test, paste the rows below, set 150% and choose Add keyframes. The first zoom lands a quarter of the way across the frame at one second. The second lands on the right at three seconds. For your own clicks, count seconds from the start of the trimmed clip and measure each coordinate from 0 to 1, starting at the top left.",
        illustration: {
          mod: "filmcraft-zoom-clicks",
          alt: "FilmCraft’s Zoom clicks dialog with three sample positions and the zoom set to 150%.",
        },
        example: "seconds,x,y\n1,0.25,0.5\n3,0.75,0.5",
      },
    },
    notes: [
      {
        title: "What happened on export", // i18n-ignore: English editorial edition only.
        detail:
          "In FilmCraft 0.21.1, two clicks produced 16 editable keyframes. We verified all 96 frames of the Motion JPEG MOV. Reopening the project and exporting again produced an identical file. The H.264 MP4 encoder failed to start in our test. If your client requires MP4, try a short export on your machine before editing the full video.",
        label: "FilmCraft source and issues", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/filmcraft",
      },
      {
        title: "Do you need automatic captions?", // i18n-ignore: English editorial edition only.
        detail:
          "CapCut can generate captions from speech. In FilmCraft we verified two ways to deliver existing captions. Burn them into the picture so they’re always visible, or export an SRT file for a player that lets viewers switch them off. We didn’t test speech recognition.",
        label: "How CapCut generates captions", // i18n-ignore: English editorial edition only.
        url: "https://www.capcut.com/help/how-to-recognise-subtitles",
      },
    ],
  },
};

export function alternativeGuide(slug: string) {
  return guides[slug];
}
