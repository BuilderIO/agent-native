import { evidenceUrl } from "./store-photo-report-data";

export const templateSource = evidenceUrl.replace(
  "README.md",
  "fieldwork/visual/template-edits.md",
);

const samplePath = "/store-preview/samples/psd/";
const button = samplePath + "jungle-button.png";
const labelCrop = samplePath + "info-label.png";
export const templateStudies = {
  photoshop: {
    question: "What happens when you change one word in a PSD?",
    images: [
      {
        file: button,
        label: "Original PSD", // i18n-ignore: English editorial edition only.
        alt: "SPIN in thick white letters on a purple button",
      },
      {
        file: button,
        label: "PhotoCraft",
        alt: "The full word PLAY in thinner type",
      },
      {
        file: button,
        label: "Compositor",
        alt: "Only PLA is visible on the button",
      },
    ],
    result:
      "We changed SPIN to PLAY in a 271-layer game illustration. Our Mac lacked the original Jellee font. PhotoCraft drew all four letters in a thinner face. Compositor saved the full word as editable text, but the PNG read PLA, even after we reopened the project.",
    advice:
      "We’d try PhotoCraft first for a template someone else designed. Bring the fonts with you and check a full-size export before making the rest of your edits. We couldn’t tell whether the missing font alone explained the lost Y.",
    source: "See the original artwork and both Mac tests",
  },
  photocraft: {
    question: "Could a teammate pick up the PSD in Photoshop?",
    images: [
      {
        file: samplePath + "jungle-before.png",
        label: "Original in Photoshop", // i18n-ignore: English editorial edition only.
        alt: "A cartoon monkey covers the lower left of the game board",
      },
      {
        file: samplePath + "jungle-reopened.png",
        label: "PhotoCraft edit reopened in Photoshop", // i18n-ignore: English editorial edition only.
        alt: "Hiding the monkey reveals the fruit and the left column of numbers",
      },
    ],
    result:
      "We hid the monkey in PhotoCraft and sent the layered file back to Photoshop. We made the same edit in Photoshop as a control. After Photoshop saved both versions, all 271 layer images matched pixel for pixel. The 31 type layers, 92 vector masks and 14 Smart Object placements survived.",
    advice:
      "We’d be comfortable making a visibility change like this. We didn’t replace the artwork inside a Smart Object, and a missing font kept us from testing a text change in Photoshop. Check your final PNG too. When we exported the original illustration from both apps, the edges around the monkey’s face looked different up close.",
    source: "Check the layers, export differences and original PSD",
  },
  compositor: {
    question: "Will text stay in place when you import a PSD?",
    images: [
      {
        file: labelCrop,
        label: "Original PSD", // i18n-ignore: English editorial edition only.
        alt: "OFFLINE centered on a dark status button",
      },
      {
        file: labelCrop,
        label: "PhotoCraft",
        alt: "AWAY appears in the original label area",
      },
      {
        file: labelCrop,
        label: "Compositor",
        alt: "AWAY sits to the left of the status button",
      },
    ],
    result:
      "We replaced OFFLINE with AWAY in a Photoshop template. Compositor drew every letter, but the label was already out of place on import. The new label started 60 pixels farther left and 8 pixels higher than it did in PhotoCraft. At actual size, that put the word outside its button.",
    advice:
      "Check the Layers panel too. Compositor dropped three adjustment layers and turned 12 Smart Objects into pixels. The mask on a fill layer held up well. We inverted it, saved, reopened and inverted it again. Every pixel of Compositor’s first export came back.",
    source: "See the status graphic, mask test and export results",
  },
} as const;

export function templateMarkdown(editor: keyof typeof templateStudies) {
  const study = templateStudies[editor];
  return [
    "## " + study.question,
    study.result,
    study.advice,
    "[" + study.source + "](" + templateSource + ")",
  ].join("\n\n");
}
