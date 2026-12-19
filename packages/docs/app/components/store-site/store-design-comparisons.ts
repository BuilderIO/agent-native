// English editorial content, like the listing features. Localized guides retain
// their own recommendation and trial until a matching edition is available.
const guides = {
  photoshop: {
    app: "photocraft",
    relatedGuides: ["lightroom", "pixelmator", "illustrator"],
    relatedMods: [
      "photocraft-separate-texture",
      "photocraft-check-fringes",
      "compositor-compare-edits",
    ],
    title: "PhotoCraft vs. Photoshop", // i18n-ignore: English edition only. Other locales use their own alternatives.title.
    lead: "PhotoCraft is a free, open-source Photoshop alternative for layered edits. Add History wipe to drag a divider across your work and compare it with the original.",
    alt: "PhotoCraft with a title layered over The Great Wave and the Curves panel open",
    test: "Can you send the file back?",
    trial:
      "Keep Photoshop for client handoffs until a layered PSD passes this test. Work on a copy. Change a mask and a line of text in PhotoCraft. Reopen the saved copy in Photoshop. Check that the text is editable and compare mask edges and blending at full size. If the layers flatten, stick to finished exports such as PNGs.",
    costTitle: "What does Photoshop cost?",
    cost: "PhotoCraft is free. Adobe lists the standalone Photoshop plan for individuals at US$22.99 a month with an annual commitment, billed monthly. Weigh that against the time you’d spend rebuilding layers for each handoff.",
    source: "Adobe plans and pricing",
    url: "https://www.adobe.com/products/photoshop/plans.html",
    mod: "photocraft-history-wipe",
    customize: "Compare a retouch with the original",
    example:
      "Pin a history state before you change the contrast. With History wipe in PhotoCraft, drag the divider across the same edge to see where detail disappears. Installing the mod requires an AI connection and may use paid credits.",
    modAlt: "History wipe divider through a color test image in PhotoCraft",
  },
  figma: {
    app: "figcraft",
    relatedGuides: ["illustrator", "miro", "photoshop"],
    relatedMods: [
      "figcraft-check-tap-zones",
      "figcraft-stress-test-text",
      "openpencil-remap-fonts",
      "openpencil-spacing-guides",
    ],
    title: "FigCraft vs. Figma", // i18n-ignore: English edition only. Other locales use their own alternatives.title.
    lead: "FigCraft is a free, open-source Figma alternative for clickable prototypes. Prefer tools at the top? Add Classic UI to move the toolbar above your canvas.",
    alt: "Three mobile travel screens side by side on the FigCraft canvas",
    test: "Can a teammate finish the flow?",
    trial:
      "Keep Figma for shared libraries and live reviews. For a prototype, recreate the cart and confirmation screens in FigCraft. Link the checkout button and ask a teammate to complete the order without hints. Compare line breaks and spacing with the original. To inspect an existing Figma file locally, try OpenPencil.",
    costTitle: "When is Figma free?",
    cost: "FigCraft and Figma Starter are both free. Starter includes unlimited drafts. For team libraries, Figma lists a Professional Full seat at US$16 a month on annual billing. Weigh that against rebuilding components and moving review notes.",
    source: "Figma plans and seat prices",
    url: "https://www.figma.com/pricing/",
    mod: "figcraft-classic-tools",
    customize: "Move the toolbar to the top",
    example:
      "Classic UI docks tools above the FigCraft canvas and keeps Layers on the left and Design on the right. Connect an AI provider in Agent-Native to install the mod. Provider charges may apply.",
    modAlt: "FigCraft with the Classic UI toolbar above a Field notes cover",
  },
};

export function designComparison(slug: string) {
  return slug === "figma" || slug === "photoshop" ? guides[slug] : undefined;
}
