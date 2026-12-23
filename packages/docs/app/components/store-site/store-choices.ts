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

export const photoshopTitle = "Best free Photoshop alternatives in 2027"; // i18n-ignore: English editorial edition only.

const choices: Partial<Record<string, EditorChoice>> = {
  ...creativeChoices,
  ...documentChoices,
  photoshop: {
    artwork: {
      src: "/store-preview/samples/lake-photocraft.webp",
      width: 1560,
      height: 1020,
    },
    title: photoshopTitle, // i18n-ignore: English editorial edition only.
    lead: "What would you miss if you gave up Photoshop? We compared two free, open-source editors, **PhotoCraft** and **Compositor**, with **Adobe Photoshop** to see how they handle the work behind a finished image, from the first color correction to a last-minute client revision.",
    prompt:
      "When I export a JPEG, warn me if I’ve left a layer named Proof visible.",
    columns: ["PhotoCraft", "Photoshop"],
    rows: [
      [
        "PSD compatibility",
        "**All 26 PSDs reopened in Photoshop** after we added an empty layer in PhotoCraft’s Mac app. That doesn’t test changing a mask, text or a filter. Some patterns and color adjustments looked different while we worked in PhotoCraft.",
        "After replacing a missing font, we could **edit the text we added in PhotoCraft**. If a client needs to adjust layer effects, keep the master in Photoshop.",
      ],
      [
        "Reusable designs",
        "**Check which layers you can edit** after opening a PSD. PhotoCraft can preserve some data it doesn’t understand when you save the file.",
        "**Replace artwork in a Smart Object** to reuse the same perspective and effects for the next image.",
      ],
      [
        "Batch editing and plug-ins",
        "**Photoshop plug-ins may be missing**. PhotoCraft lists .8BF filters and UXP panels as gaps. Check whether your usual filters are available.",
        "**Run an Action across a folder** with Batch. If the Action uses a plug-in, check that it’s installed and inspect a single output first.",
      ],
      [
        "Cost for one person",
        "**The open-source editor is free**. If you keep Adobe’s Photography plan for Lightroom, switching editors alone won’t lower your bill.",
        "Adobe’s Photography plan includes **Photoshop and Lightroom for $19.99** a month. Photoshop alone costs $22.99. Both US plans are annual, billed monthly, checked December 2026.",
      ],
    ],
    voices: [
      {
        label: "A designer making a video title card", // i18n-ignore: English editorial edition only.
        body: "A designer on deadline built a textured background in PhotoCraft. The familiar tools helped, but selecting the artwork took several clicks with the Magic Wand. The designer also missed separate color controls for the bevel.",
        url: "https://www.reddit.com/r/graphic_design/comments/1xaeofd/real_world_experience_an_deep_dive_on_artcrafts/",
      },
      {
        label: "A business card mockup in both editors", // i18n-ignore: English editorial edition only.
        body: "In Polygonus’s test, Photoshop CC 2015 could still edit the type and Smart Objects after PhotoCraft saved the file. Editing the text inside PhotoCraft 0.23.1 reset its styling.",
        url: "https://polygonus.tech/reviews/photocraft/",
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
        "Choose **Export to Link** for a fixed copy. Send a new link after revisions. Start a live session when everyone should edit together.",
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
