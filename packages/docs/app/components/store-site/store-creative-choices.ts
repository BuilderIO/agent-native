// English editorial comparisons. Product capabilities come from the linked
// documentation. Each field report describes the contributor’s own experience.
export const creativeChoices = {
  figma: {
    artwork: {
      src: "/store-preview/samples/night-drive-figcraft.webp",
      width: 1800,
      height: 1060,
    },
    title: "FigCraft vs. Figma", // i18n-ignore: English editorial comparison.
    lead: "FigCraft is a free, open-source design tool that can keep an entire project **on your computer**. Figma brings designers and developers into a **shared file**. What changes when you take a design from the first frame to developer handoff?",
    prompt:
      "Flag any button whose label wraps when I switch languages. Show me the frame and the text.",
    columns: ["FigCraft", "Figma"],
    rows: [
      [
        "Sharing prototypes",
        "Export a **clickable prototype in one HTML file**. The client can open it in a browser on the plane.",
        "**Share a prototype link**. When you revise the design, the client can return to the same link.",
      ],
      [
        "Component libraries",
        "**Link a local library file** or publish it on a FigCraft server you manage. Linked designs can check for updates and keep their overrides.",
        "Publish to **a team library hosted by Figma**. Other files can receive your button updates without a separate server. Publishing requires an eligible plan.",
      ],
      [
        "Live collaboration",
        "Start a live session over a local network or a server. In FigCraft, **live editing is still in preview**.",
        "Reviewers can **comment without editing** the design. Grant view or edit access to the same file.",
      ],
      [
        "Developer handoff",
        "Inspect padding and **compare property changes** since a frame was marked ready. Export code for a selected design.",
        "**Inspect a layer’s design tokens** in Dev Mode. Developers can see the variables, styles and component properties behind the design.",
      ],
    ],
    voices: [
      {
        label: "A first look at FigCraft on video", // i18n-ignore: English editorial edition only.
        body: "Jump to 1:16 for the Figma file import or 4:02 for components and auto layout.",
        url: "https://youtu.be/GViXkqTHVS8?t=76",
      },
      {
        label: "Why text can wrap differently after import", // i18n-ignore: English editorial edition only.
        body: "A design can look different even when both editors use the same font. If a character is missing, each editor can choose a different substitute. For a multilingual project, use a typeface that covers all the languages in the design.",
        url: "https://github.com/storytold/figcraft/issues/2524",
      },
    ],
    sources: [
      {
        label: "FigCraft library files and server sharing", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/figcraft/blob/7caa0f2a188a0ce83e7d50562dfff50d81705d20/docs/components-parity.md#libraries",
      },
      {
        label: "Figma plans and seat prices", // i18n-ignore: English editorial edition only.
        url: "https://www.figma.com/pricing/",
      },
      {
        label: "FigCraft’s editor and offline prototype export", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/figcraft#readme",
      },
      {
        label: "What survives a .fig conversion", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/figcraft/blob/main/docs/file-format-parity.md",
      },
      {
        label: "Sharing files and prototypes in Figma", // i18n-ignore: English editorial edition only.
        url: "https://help.figma.com/hc/en-us/articles/360040531773-Share-files-and-prototypes",
      },
      {
        label: "Figma library publishing and plans", // i18n-ignore: English editorial edition only.
        url: "https://help.figma.com/hc/en-us/articles/360025508373-Publish-a-library",
      },
      {
        label: "Figma’s guide to Dev Mode", // i18n-ignore: English editorial edition only.
        url: "https://help.figma.com/hc/en-us/articles/15023124644247-Guide-to-Dev-Mode-in-Figma",
      },
    ],
  },
  illustrator: {
    title: "VectorCraft vs. Illustrator", // i18n-ignore: English editorial comparison.
    lead: "VectorCraft is a free, open-source Illustrator alternative for delivering a logo as an SVG or PDF. If their next designer needs to open the master in Illustrator and adjust a live effect, keep that master in Illustrator. A PDF can look exactly right while the underlying artwork has changed.",
    prompt:
      "Before I export an SVG, list text layers that still depend on a font the client might not have.",
    columns: ["VectorCraft", "Illustrator"],
    rows: [
      [
        "A logo for the web",
        "Build shapes with Pathfinder and Shape Builder. Keep the editable .vectorcraft file and **export SVG for the site**.",
        "**Keep the .ai original** for revisions and send an SVG for the site. You can also save a PDF-compatible copy inside the .ai file.",
      ],
      [
        "A client’s .ai file",
        "**Opens PDF-compatible .ai files**. The project flags layer structure and live effects as possible losses when saving back.",
        "**Native .ai preserves Illustrator’s editing data**. Choose it when a collaborator needs to change an effect’s settings later.",
      ],
      [
        "A print handoff",
        "**Export PDF/X** for a printer that accepts it. Ask which standard the shop needs before preparing the artwork.",
        "**PDF/X-4 preserves live transparency**. For a PDF that must reopen in Illustrator, embedding Illustrator editing data increases file size.",
      ],
      [
        "A 3D mockup",
        "**Adjust roughness and metallic finish** for simple artwork. The project lists ray tracing and Adobe Substance materials as gaps.",
        "**Use ray tracing** to render lighting, shadows and surfaces for a product illustration.",
      ],
    ],
    voices: [
      {
        label: "Why a scaled SVG can look heavier", // i18n-ignore: English editorial edition only.
        body: "A contributor isolated an import bug with two 4-point lines. Scaling the drawing threefold made both 12 points thick, even though one line was supposed to stay at 4. The team fixed the bug. The sample is a useful check for icon sets that rely on fixed-width strokes.",
        url: "https://github.com/storytold/vectorcraft/issues/131",
      },
      {
        label: "Exchanging artwork with another illustrator", // i18n-ignore: English editorial edition only.
        body: "An artist asked for AI and EPS export to collaborate with other artists. The project now tracks both requests as resolved. A recipient who works in Illustrator still needs an exported file rather than the .vectorcraft original.",
        url: "https://github.com/storytold/vectorcraft/issues/3191",
      },
    ],
    sources: [
      {
        label: "VectorCraft’s supported formats and known limits", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/vectorcraft#readme",
      },
      {
        label: "Adobe’s guide to saving Illustrator artwork", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/illustrator/desktop/save-and-export/export-files-to-different-formats/save-artwork-in-illustrator-ai-format.html",
      },
      {
        label: "PDF/X and Illustrator editing options", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/illustrator/desktop/save-and-export/export-files-to-different-formats/pdf-x-standards-compatibility-general-options.html",
      },
      {
        label: "Ray tracing in Illustrator", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/in/illustrator/desktop/special-effects-styles/create-3d-graphics/render-3d-vector-artwork.html",
      },
    ],
  },
  lightroom: {
    title: "LightCraft vs. Lightroom", // i18n-ignore: English editorial comparison.
    lead: "LightCraft is a free, open-source photo editor for sorting shoots and editing RAW files on your computer. Choose Lightroom if you want to start an edit on your phone and finish it on a laptop. If clients expect the look of your Lightroom Classic presets, compare a few finished photos before switching.",
    prompt:
      "Add the star rating and filename below each photo on my contact sheet.",
    columns: ["LightCraft", "Lightroom and Lightroom Classic"],
    rows: [
      [
        "Moving a Classic catalog",
        "In LightCraft, choose **File → Import Lightroom Catalog** and open your .lrcat file. Choose “Create a new library” to keep the import separate. Ratings, flags and collections come over. Originals stay in place.",
        "**Keep your Classic catalog** if you rely on Smart Collections. They become regular albums in LightCraft and stop updating automatically. LightCraft also can’t reproduce Adobe’s camera profiles or all of its mask settings.",
      ],
      [
        "Comparing two photos",
        "Zoom in on a detail and **both photos move together**. The optional Blink Compare mod flips between the shots in the same spot, so small changes stand out.",
        "Lightroom and Classic both let you **compare shots side by side**. Classic also lets you zoom in on one photo while keeping the other in full view.",
      ],
      [
        "Sorting a shoot",
        "**Filter by flag and star rating** to see just the favorites you’ve marked for a client.",
        "Classic keeps a desktop catalog. Sync a collection to **review picks on your phone** or on the web.",
      ],
      [
        "Working away from the desk",
        "**Keep the library on your computer** and export finished images or a contact sheet for review.",
        "Lightroom can **store full originals in the cloud**. Classic uploads smaller Smart Previews of photos synced from its catalog.",
      ],
      [
        "Retouching a portrait",
        "**Brush a mask by hand** or install a separate model to select objects. Sky and Subject use built-in selection rules.",
        "Classic’s **People masks isolate individual features** such as hair. You can adjust one person in a group portrait.",
      ],
      [
        "Printing proofs",
        "**Export a contact sheet** with filenames as a PDF. Open the PDF in a viewer to print it.",
        "You can **print directly from Classic**. Its Print module lays out contact sheets and picture packages.",
      ],
    ],
    voices: [
      {
        label: "A sunset portrait in both editors", // i18n-ignore: English editorial edition only.
        body: "PHLEARN’s Aaron Nace opened the same RAW portrait in both apps. Even after he copied Lightroom’s slider settings, the LightCraft version looked cooler and flatter. Try a backlit portrait of your own and compare the warmth of the skin and the detail in the sky.",
        url: "https://phlearn.com/magazine/lightcraft-vs-lightroom/",
      },
      {
        label: "What changed in the export", // i18n-ignore: English editorial edition only.
        body: "Wedding photographer Manuel Rossi thought his Barcelona photos looked softer in LightCraft. The sharpness difference disappeared in the exports, but the brightest parts of the sky still lost detail. Before you sharpen the photo, export the same shot from both apps and compare the files at full size.",
        url: "https://www.manuelrossi.com/en/blog/lightcraft-free-lightroom-clone/",
      },
    ],
    sources: [
      {
        label: "Compare photos in Lightroom desktop", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/lightroom/desktop/organize-photos/compare-photos.html",
      },
      {
        label: "Compare photos in Lightroom Classic", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/lightroom-classic/desktop/viewing-photos/browse-compare-photos.html",
      },
      {
        label: "What LightCraft imports from Lightroom Classic", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/lightcraft/blob/84fad67b66816941bd8b35adf86f60ec5155413c/docs/lightroom-catalog-import.md",
      },
      {
        label: "LightCraft’s library, masks and print tools", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/lightcraft#readme",
      },
      {
        label: "Adobe’s Lightroom and Classic feature comparison", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/lightroom-classic/desktop/kb/lightroom-feature-comparison.html",
      },
      {
        label: "Which files Classic syncs", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/lightroom-classic/desktop/technical-support/workflow-issues/sync-issues/sync-faq.html",
      },
      {
        label: "Selecting people in Lightroom Classic", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/lightroom-classic/desktop/process-and-develop-photos/masking.html",
      },
      {
        label: "Printing contact sheets in Classic", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/lightroom-classic/desktop/print-photos/print-module-basics.html",
      },
    ],
  },
} as const;
