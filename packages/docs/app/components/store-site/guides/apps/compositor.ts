import { compositorDailyEditing } from "../clips";
import { photocraftCompositorPerformance } from "../photocraft-compositor-performance";
import { photoshopReports } from "../review-quotes";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const compositor: AppGuide = {
  id: "compositor",
  name: "Compositor",
  path: "/apps/reviews/compositor/",
  quickTake:
    "Choose **Compositor** for your own graphics on Apple silicon. Keep Photoshop for clients who expect editable PSDs.",
  title: "Compositor review 2027: Can it replace Photoshop?",
  intro:
    "A poster that’s ready to print today might still need **another round of edits in Photoshop** next month. Will your colors, lettering and layers survive the round trip?",
  description:
    "Compositor suits people with a newer Mac who want a simple photo editor and mostly share finished images. Keep Photoshop if you trade layered PSDs.",
  verdict: {
    intro:
      "A headline you can still edit in **Compositor** may turn into pixels when you send the poster to Photoshop.",
    good: [
      "**Reuse one project for a series of posters.** Headlines and layers stay editable when you reopen it, so you can change the date and export a fresh image.",
      "**The photo gets most of the window.** Select a headline and its size and alignment appear just above the canvas.",
      "**It removed more background than PhotoCraft did.** Photoshop still kept more of the owl’s wispy feathers.",
    ],
    bad: [
      "**Colors can shift and letters can disappear.** Green shadows turned yellow in our Hubble photo, and a city name lost its last letter both on screen and in the exported picture.",
      "**A PSD can lose editable type.** Sending our poster back as a PSD turned text into pixels, and a repeated logo in a Smart Object needs replacing by hand.",
      "**You need Apple silicon and macOS 26 or later.** There’s no official Windows or Linux version, but you can use PhotoCraft for free in a browser.",
    ],
  },
  edition: "Reviewed December 2026 · Apple silicon, macOS 26 or later",
  performance: photocraftCompositorPerformance.summary,
  choice: "A free, open-source alternative to Photoshop",
  reason:
    "Compositor keeps the canvas uncluttered and the text in its own projects editable. You need Apple silicon and macOS 26 or later.",
  window: {
    src: "/store-preview/samples/lake-compositor.webp",
    width: 1300,
    height: 816,
    alt: "The alpine lake photograph open in Compositor with the toolbar and Layers panel visible",
  },
  slides: [
    {
      src: "/store-preview/samples/riviera-compositor.webp",
      alt: "Riviera travel poster imported with five separate layers in Compositor",
      caption: "All five layers remain separate.",
    },
    {
      src: "/store-preview/samples/riviera-compositor-sun.webp",
      alt: "Compositor with the sun moved to the left behind the Riviera coastline",
    },
  ],
  originalLead: "/store-preview/samples/riviera-photoshop.webp",
  compatibility: {
    heading: "Sharing files with Photoshop",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**A PSD can look right and still lose editable layers.** Compositor’s own project format keeps type editable.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Photoshop templates (19 checked)",
          cells: [
            { status: "partial", text: "10 of 19 passed" },
            "**Seven templates lost texture or shading** and two changed color. Ten of 19 kept their appearance and our edit in both apps.",
          ],
        },
        {
          app: "Sample PSDs (22 compared)",
          cells: [
            { status: "partial", text: "10 of 22 looked right" },
            "**Some adjustments had no effect.** Compositor skipped Brightness/Contrast, Exposure, Invert and Threshold layers, and Curves made no visible difference.",
          ],
        },
        {
          app: "Sample PSDs sent back to Photoshop",
          cells: [
            { status: "partial", text: "9 of 10 looked right" },
            "Five of the nine copies that looked right in Photoshop were harder to edit, even though we’d only added an empty layer. On a separate poster, Compositor **turned type into pixels**.",
          ],
        },
        {
          app: "Native Compositor project",
          cells: [
            { status: "verified", text: "Stays editable" },
            "We could still edit headlines and layers after reopening the project.",
          ],
        },
        {
          app: "Pixelmator Pro file (.pxd)",
          cells: [
            { status: "missing", text: "Refused all 10 tried" },
            "**Compositor can’t open PXD files.** Pixelmator Pro can export a PNG or PSD instead.",
          ],
        },
      ],
      caption:
        "Each of the 22 small PSDs isolates a single Photoshop feature. We excluded three 32-bit files and one artboard from the original 26.",
    },
    body: "**An import can change without warning.** Compositor listed most problems, but gave no warning when a file combining clipping and blend modes changed.",
    evidence: {
      label: "See all 26 results",
      href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/mac-apps/README.md",
    },
  },
  headline: "How does Compositor feel next to Photoshop?",
  body: "**Photoshop’s tool strip and layer stack are easy to find here.** Select a headline and its size and alignment appear above the canvas.",
  result:
    "Moving artwork around a poster feels much like Photoshop, and layers are easy to pick out in the panel. Use Import rather than Open Project to open a PSD file.",
  snag: "Compositor warns you when it turns Smart Objects into ordinary image layers, so replacing a logo across mockups becomes a manual job.",
  proof: "changing-a-word-in-a-saved-compositor-project",
  comparison: "Features",
  notes: {
    "open-psd":
      "Compositor opened 23 of our 26 sample PSDs and refused the three 32-bit files. It skipped some color adjustments and rendered others differently from Photoshop.",
    masks:
      "Both support layer masks. Compositor imports Photoshop layer masks and keeps their link settings.",
    curves:
      "Compositor’s code reads Curves adjustments, but in our sample file they made no visible difference. It also leaves adjustment layers out of exported PSDs.",
    "smart-filters":
      "A Gaussian Blur filter layer stayed editable after we saved, quit and reopened the file in Compositor 2.2.1 for Mac. We tried only that filter. Imported Photoshop Smart Objects become pixel layers.",
    history:
      "Photoshop lets you revisit snapshots in its History panel. Compositor keeps undo history for the current session.",
    divider:
      "Photoshop includes View > Quick Compare. In Agent-Native, the optional Compare edits mod adds a draggable divider between two saved images or project previews.",
    "psd-handoff":
      "Compositor keeps masks on PSD export, but turns text into pixels so Photoshop can’t re-edit the wording.",
    actions:
      "Photoshop plays .atn action sets for batch work. Compositor can’t run Photoshop actions.",
    plugins:
      "Photoshop hosts UXP plug-in panels. Compositor can’t run Photoshop UXP panels.",
  },
  tradeoff:
    "**The project keeps more editable layers than the PSD.** Compositor lets you edit type, layers, masks and color adjustments, but a Photoshop copy turns type into pixels and drops adjustment layers such as Curves.",
  takeaway:
    "**Choose Compositor to make your own Mac graphics** if you have Apple silicon and macOS 26 or later. Reuse the same .comp project for each podcast cover or tour poster and export a fresh PNG.\n\n**Clients can lose editable layers.** Compositor turns text into pixels on PSD export, drops adjustment layers and flattens Smart Objects, and colors or lettering can shift on import.\n\n**Keep Photoshop if you trade layered PSDs** or rely on actions, UXP panels or an older Mac. If you need Windows, Linux or a browser editor, try PhotoCraft.",
  method: [
    [
      "Photoshop is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    ["PhotoCraft kept Smart Objects in both small samples we tried."],
    [
      "We used Compositor 2.1.1 for the sample PSDs and their saved copies, cutouts, object removal, the space photo and the city name. Our copy ran offline, with update checks and access to ChatGPT’s and Claude’s settings turned off.",
    ],
    [
      "We also tried opening 10 published Pixelmator Pro (.pxd) files in Compositor 2.1.1 on an Apple silicon Mac; none opened. We used version 1.9.5 without those limits to move the sun, send the poster back to Photoshop and reopen a saved project.",
    ],
    [
      "We used free Photoshop templates from two design sites with PhotoCraft’s web edition, version 0.24.6, and Compositor 1.9.5. We compared how each template looked in the app and in Photoshop. Then we made one edit in the app, saved a PSD and compared it in Photoshop with the same edit made there. A script checked that each edit was there. Two AI reviewers compared the pictures without knowing which app made them. When they disagreed, a third one decided. We planned to use 20 templates, but only 19 qualified for the test. One download was larger than our usual 100 MB limit. After others had dropped out, we raised the limit to 250 MB to include it. Main problems in the templates that failed in Compositor: texture, light or shading that was missing or flatter (7) and clearly different colors (2).",
    ],
    [
      "The small sample files don’t count toward a grade. Compositor opened 23 of 26 sample PSDs. We excluded the three 32-bit files it refused and one artboard. Of the 22 we compared, ten looked right in Compositor. We added an empty layer to those ten and exported PSDs. A script reopened them in Photoshop. Nine still looked right with the edit in place, though five came back less editable. We allowed a difference of up to eight levels per color channel on a scale of 0 to 255.",
    ],
    [
      "We kept the default settings for the cutout and object removal, then tried Advanced on the cutout too. In the features grade, a tool that works only partly counts half. ",
      {
        text: "Steps and results",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/cutouts-and-removal.md#compositor",
      },
    ],
    [
      "Photoshop picture: The title is an image in this file, so changing the wording means replacing the lettering.",
    ],
  ],
  original: "photoshop",
  reports: [photoshopReports],
  stories: [
    {
      kind: "story",
      id: "daily-editing",
      heading: "Can I keep editing a layered poster?",
      blocks: [
        {
          text: [
            "**Compositor suits layered Mac graphics you keep in its own .comp format.** Headlines, layers and masks stay editable when you reopen a project, and in our Mac timing test it opened and exported a large layered file faster than PhotoCraft.",
          ],
        },
        {
          text: [
            "Users on the bug tracker say that changing font size or letter spacing sometimes changed the whole layer when they selected just a few words. Others had trouble clearing a selection, switching layers or using shortcuts on non-English keyboards.",
          ],
        },
        {
          text: [
            "Compositor also can’t play Photoshop actions or load UXP plug-ins, and it turns imported Smart Objects into plain pixels. In Agent-Native, the optional Compare edits mod adds a before-and-after divider for saved images or .comp Quick Look previews.",
          ],
        },
      ],
      clip: compositorDailyEditing,
    },
    {
      kind: "story",
      id: "cutouts",
      heading: "How clean are the cutouts?",
      blocks: [
        {
          text: [
            "**Our cutout had rough edges.** Compositor removed almost all the background but left a patch between the owl’s ear feathers and a jagged rim around the face.",
          ],
        },
        {
          text: [
            "Advanced softened the rim but kept the patch. PhotoCraft left more background on the same photo, while Photoshop kept more fine feathers and is the better choice for hair or fur.",
          ],
        },
        {
          images: [
            {
              label: "Photoshop",
              detail: "one click",
              src: "/store-preview/guides/photocraft/photoshop-cutout.webp",
              alt: "An owl cut out cleanly in Photoshop, with its layer mask showing in the Properties panel",
              width: 2000,
              height: 1250,
            },
            {
              label: "Compositor",
              detail: "Remove Background, Basic",
              src: "/store-preview/guides/compositor/cutout.webp",
              alt: "The same owl cut out in Compositor, with a patch of background left between the feathers of the left ear",
              width: 2000,
              height: 1250,
            },
          ],
        },
      ],
      credit: [...creditParts([works.owl])],
    },
    {
      kind: "story",
      id: "connecting-chatgpt-or-claude",
      heading: "Can ChatGPT or Claude edit the layers in my project?",
      blocks: [
        {
          text: [
            "Compositor’s Mac app has code that lets an assistant inspect and edit layers through MCP, though we haven’t tried it with ChatGPT or Claude. **The Agent-Native version disables MCP automation.**",
          ],
        },
        {
          text: [
            "The standard Mac app has ",
            {
              text: "permission to change ChatGPT’s settings folder and read some of Claude’s settings",
              href: "https://github.com/robbietilton/Compositor/blob/v2.1.1/Config/Compositor.entitlements",
            },
            ". The app uses those permissions for the ",
            {
              text: "Connect buttons in Settings",
              href: "https://github.com/robbietilton/Compositor/blob/v2.1.1/docs/mcp.md",
            },
            ".",
          ],
        },
        {
          text: [
            "You can do everything else in this review without connecting either one. The Agent-Native version uses a private settings folder, though macOS can still share recent files with other copies of Compositor.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "removing-objects",
      heading: "Can it remove an object from a photo?",
      blocks: [
        {
          text: [
            "**Small objects on a soft background are easier to remove.** Both bright stars disappeared cleanly from our nebula photo.",
          ],
        },
        {
          text: [
            "Removing a bus left believable ground, but the hill ended abruptly and the sky had a pale smudge. Photoshop’s fill needs less cleanup if you do this often.",
          ],
        },
        {
          images: [
            {
              label: "Original",
              src: "/store-preview/guides/compositor/remove-before.webp",
              alt: "An abandoned bus in the desert, outlined with the Lasso in Compositor",
              width: 2000,
              height: 1250,
            },
            {
              label: "Photoshop",
              src: "/store-preview/guides/photocraft/photoshop-remove-after.webp",
              alt: "The bus replaced with desert ground in Photoshop",
              width: 2000,
              height: 1250,
            },
            {
              label: "Compositor",
              src: "/store-preview/guides/compositor/remove-after.webp",
              alt: "The bus replaced with desert ground in Compositor, with a hill cut off sharply and a pale, smudged patch of sky",
              width: 2000,
              height: 1250,
            },
          ],
        },
      ],
      credit: [...creditParts([works.desertBus])],
    },
  ],
  studies: {
    "color-adjustments": {
      heading: "Will Photoshop colors survive the move?",
      body: "**All 12 layers survived, but the colors changed.** In our nebula photo, green shadows turned mustard yellow and the export contained no blue.\n\nCompositor warned us that adjustments could look different.",
    },
    "template-test": {
      heading: "Will the lettering on my poster fit?",
      result:
        "**Our city names lost their last letter.** Compositor showed NICE as NIC and LYON as LYO on screen and in the export, even with the font installed.\n\nPhotoshop and PhotoCraft showed both words in full.",
      advice:
        "Widening our text box restored the last letter, but we had to center the word again.",
      evidence: {
        label: "Compare the type layers and exports",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#type-on-the-riviera-poster",
      },
    },
  },
};
