import { creativeChoices } from "./store-creative-choices";
import { documentChoices } from "./store-document-choices";

export type EditorChoice = {
  title: string;
  artwork?: { src: string; width: number; height: number };
  lead: string;
  prompt: string;
  columns: readonly [string, string];
  rows: readonly (readonly [string, string, string])[];
  voices: readonly { label: string; body: string; url: string }[];
  sources: readonly { label: string; url: string }[];
};

const choices: Partial<Record<string, EditorChoice>> = {
  ...creativeChoices,
  ...documentChoices,
  photoshop: {
    artwork: {
      src: "/store-preview/samples/riviera-editor.webp",
      width: 2000,
      height: 1660,
    },
    title: "PhotoCraft vs. Photoshop", // i18n-ignore: English editorial edition only.
    lead: "If you deliver a finished poster or a JPEG, PhotoCraft gives you layers, masks and curves for free. If a client will change the headline or swap the photo in Photoshop, keep the master in Photoshop. A PSD can look right and still be hard to edit.",
    prompt:
      "When I export a JPEG, warn me if I’ve left a layer named Proof visible.",
    columns: ["PhotoCraft", "Photoshop"],
    rows: [
      [
        "Sending a PSD back",
        "PhotoCraft is in early alpha. Its compatibility notes describe files that render differently, and **Photoshop may reject some exports**.",
        "**Keep the editable master in Photoshop** when a client needs live type or complex layer effects. Include linked assets and check that they have the fonts.",
      ],
      [
        "Replacing artwork",
        "**Check which layers you can edit** after opening a PSD. PhotoCraft can preserve some data it doesn’t understand when you save the file.",
        "**Replace artwork in a Smart Object** to reuse the same perspective and effects for the next image.",
      ],
      [
        "Running a studio preset",
        "**Photoshop plug-ins may be missing**. PhotoCraft lists .8BF filters and UXP panels as gaps. Check the filters your preset calls before moving a whole shoot.",
        "**Run an Action across a folder** with Batch. If the Action uses a plug-in, check that it’s installed and inspect a single output first.",
      ],
      [
        "Cost for one person",
        "**The open-source editor is free**. If you keep Adobe’s Photography plan for Lightroom, switching editors alone won’t lower your bill.",
        "Adobe’s Photography plan includes **Photoshop and Lightroom for $19.99** a month. Photoshop alone costs $22.99. Both US plans are annual, billed monthly, checked December 19, 2026.",
      ],
    ],
    voices: [
      {
        label: "A designer making a video title card", // i18n-ignore: English editorial edition only.
        body: "A designer on deadline built a textured background in PhotoCraft. The familiar tools helped, but selecting the artwork took several clicks with the Magic Wand. The designer also missed separate color controls for the bevel.",
        url: "https://www.reddit.com/r/graphic_design/comments/1xaeofd/real_world_experience_an_deep_dive_on_artcrafts/",
      },
      {
        label: "Jürgen Wolf’s PSD test for Photografix (in German)", // i18n-ignore: English editorial edition only.
        body: "Wolf liked working with curves and masks on a Mac. In a layered Photoshop document, a shadow grew and editing type disturbed the layout. He tested version 0.9. Treat those details as things to check in your files today.",
        url: "https://www.photografix-magazin.de/photocraft-und-lightcraft-im-test/",
      },
    ],
    sources: [
      {
        label: "PhotoCraft’s PSD compatibility tests", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/photocraft/blob/main/docs/file-format-parity.md",
      },
      {
        label: "PhotoCraft’s plug-in and format gaps", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/photocraft/blob/main/docs/gaps.md",
      },
      {
        label: "Photoshop reopen test with PhotoCraft 0.15.1", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/photocraft/issues/9091",
      },
      {
        label: "Adobe’s guide to Smart Objects", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/photoshop/desktop/create-manage-layers/smart-objects/smart-objects-overview-and-benefits.html",
      },
      {
        label: "Photoshop batch processing", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/photoshop/desktop/automate-tasks/process-a-batch-of-files/batch-process-files.html",
      },
      {
        label: "Adobe plans and pricing", // i18n-ignore: English editorial edition only.
        url: "https://www.adobe.com/products/photoshop/plans.html",
      },
    ],
  },
  tldraw: {
    title: "Excalidraw vs. tldraw", // i18n-ignore: English editorial edition only.
    lead: "For a quick architecture sketch you can share in an encrypted room, start with Excalidraw. For a workshop where each group needs its own page and everyone gets one link, use tldraw.",
    prompt:
      "Add a command that labels each selected box with its status before I copy the flowchart.",
    columns: ["Excalidraw", "tldraw"],
    rows: [
      [
        "Organizing a workshop",
        "Lay out **the whole process on one canvas**. Put a frame around each stage so people can see how the stages connect.",
        "**Give each group a page** in the same document. Switch pages for the recap without panning past everyone else’s notes.",
      ],
      [
        "Sharing the result",
        "Start an **end-to-end encrypted session** on excalidraw.com. For a project README, export an SVG with the drawing embedded so you can edit it again.",
        "**Share a read-only link** when you want people to explore a large board without moving objects. Keep a .tldr copy for a separate version.",
      ],
      [
        "Moving an existing drawing",
        "**Keep the .excalidraw original**. A copy in tldraw won’t preserve every detail you need to edit the drawing back in Excalidraw.",
        "Our pasted diagram kept its labels and connectors, but **three fills became the same gray**. You can download both versions below.",
      ],
      [
        "Building a whiteboard into an app",
        "**The React component uses the MIT license**. You supply the collaboration service if you want the live rooms people know from the website.",
        "The SDK lets you define custom shapes and synchronize a shared document. **Production use requires a license key**. This applies to developers embedding the editor.",
      ],
    ],
    voices: [
      {
        label: "How one Obsidian user shares complex diagrams", // i18n-ignore: English editorial edition only.
        body: "One contributor switched to tldraw to share snapshots of multipage diagrams. A screenshot worked well for a small sketch, but teammates needed to navigate larger drawings themselves. Try opening your shared board as a viewer before sending it.",
        url: "https://www.reddit.com/r/ObsidianMD/comments/1b4k5l7/tldraw_vs_excalidraw_are_they_both_similar/",
      },
    ],
    sources: [
      {
        label: "Excalidraw app and component features", // i18n-ignore: English editorial edition only.
        url: "https://github.com/excalidraw/excalidraw",
      },
      { label: "tldraw shapes", url: "https://tldraw.dev/docs/shapes" },
      { label: "tldraw multiplayer sync", url: "https://tldraw.dev/docs/sync" },
      {
        label: "tldraw SDK licensing", // i18n-ignore: English editorial edition only.
        url: "https://tldraw.dev/community/license",
      },
    ],
  },
};
export function editorChoice(slug: string) {
  return choices[slug];
}
