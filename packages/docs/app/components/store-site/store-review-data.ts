// The comparison and the individual reviews use the same test records.
// These notes explain how those results affect a particular job.
export const reviews = [
  {
    id: "photocraft",
    name: "PhotoCraft",
    path: "/apps/reviews/photocraft/",
    title: "PhotoCraft review: Can it replace Photoshop for layered work?", // i18n-ignore: English editorial edition only.
    description: // i18n-ignore: English editorial edition only.
      "PhotoCraft is a free, open-source photo editor that feels remarkably familiar if you use Photoshop. We’d try it for a poster or a simple composite. We’d be more careful sending a client the layered file.",
    edition: "Tested December 2026 · PhotoCraft 0.24.6 for Mac · Early alpha",
    launch:
      "PhotoCraft reached the Open dialog in about a second. Photoshop took about four seconds, including the time to dismiss a low scratch space warning every time. We’d retest with more free space before calling that gap typical.",
    speed:
      "Both editors took about four tenths of a second to show the image. After the last click on Save, Photoshop wrote the PNG in roughly half the time. All six exports matched the original pixels.",
    choice: "For masks and layered images",
    reason:
      "We could reopen a project and paint right where we left off. Check the exported image carefully, though. A blend mode changed the color of a whole block in one of our test files.",
    image: "/store-preview/samples/lake-photocraft.webp",
    alt: "An alpine lake photo open in PhotoCraft with the Layers panel visible",
    headline: "How much Photoshop muscle memory carries over?",
    body: "Quite a bit if you work with layers and masks. Unlock the background, add a mask, click its thumbnail and paint in black. The important part comes tomorrow, when you need to put back a strand of hair you painted out today. Can you keep working on that same mask?",
    check: "A mask you can keep painting",
    result:
      "We made a mask in PhotoCraft, painted a stroke, saved a .pcraft project and closed the document. After reopening it in PhotoCraft 0.24.6 for Mac, we added a second stroke to the same mask. Both edits survived another save and reopen. Disabling the mask brought back every pixel of the original in the exported PNG.",
    snag: "The canvas fooled us twice. After we disabled the mask, part of the photo still looked transparent. The exported file was correct. Reopening the project refreshed the display. Artists also reported brush lag and rough cutouts with Select Subject. Try a tricky edge with your own tablet before switching.",
    proof: "painting-on-a-saved-photocraft-mask",
    comparison: "PhotoCraft vs. Photoshop",
    tradeoff:
      "If you send finished images, the biggest risk is a change you can spot in the export. If you share a PSD, you also have to check what the next person can edit. Photoshop recognized the blur on a Smart Object from PhotoCraft’s web editor. It kept the 1 px radius. We didn’t change that setting in Photoshop. On another copy, we could rewrite the headline after replacing a missing font.",
    takeaway:
      "We’d try PhotoCraft on a personal project and keep Photoshop installed for client revisions. Start with a copy of a recent job and try the action or plug-in you use every day. Repeating that step by hand could cost more than the subscription.",
    feedback:
      "Of 105 reports, 77 from Reddit qualified for the grade. The other 28 came from Hacker News. Many Reddit comments came from a single discussion, so try your own brush and tablet before relying on the score.",
  },
  {
    id: "compositor",
    name: "Compositor",
    path: "/apps/reviews/compositor/",
    title: "Compositor review: A free Mac image editor for layered graphics", // i18n-ignore: English editorial edition only.
    description: // i18n-ignore: English editorial edition only.
      "Compositor is a free, open-source Mac editor for combining pictures and type. We’d use it for a recurring graphic, like a cover that needs a new headline each week. The catch is which file you keep for next time.",
    edition:
      "Tested December 2026 · Compositor 1.9.5 · Apple silicon, macOS 26 or later",
    launch:
      "Compositor reached the Open dialog in 1.2 seconds. Photoshop took about four seconds, including a low scratch space warning on each launch. We’d retest with more free space before calling that gap typical.",
    speed:
      "Compositor took about 1.2 seconds to show the PSD, roughly three times as long as Photoshop. Use File → Import because Open disabled the file. We found all eight layers by name. Save As offered a .comp project. All six exported PNGs matched the original pixels.",
    choice: "For layouts you revise on a Mac",
    reason:
      "We changed a headline after reopening the project. Keep the .comp file because PSD export turns the letters into pixels. You’ll need an Apple silicon Mac with macOS 26 or later.",
    image: "/store-preview/apps/compositor.webp",
    alt: "Compositor’s Mac workspace with the canvas and layer controls",
    headline: "How easy is the next revision?",
    body: "On an Apple silicon Mac running macOS 26 or later, you can do most of a headline change right on the canvas. Double-click the type, select the word you want to change and press Command–Return when you’re done. There’s a small wrinkle once you have several versions of the same design.",
    check: "Two headlines, one background",
    result:
      "We saved Lake Day as a .comp project in Compositor 1.9.5, reopened it and replaced Day with Night. Both projects reopened with editable type. Of 518,400 pixels in the two PNGs, only 4,218 differed, all inside the word we replaced.",
    snag: "The Layers panel still called the edited layer Lake Day. Rename the layer too, or it’s easy to pick the wrong one when you come back to the design.",
    proof: "changing-a-word-in-a-saved-compositor-project",
    comparison: "What makes it back to Photoshop?",
    tradeoff:
      "Keep the .comp project if you expect revisions. Compositor’s PSD writer turns type into pixels and leaves out adjustment layers. A designer opening that PSD can’t simply click the headline to fix a typo or reopen your Curves settings.",
    takeaway:
      "If you make weekly graphics on a Mac, Compositor can spare you a subscription and still let you revise last week’s headline. For a shared Photoshop template with replaceable artwork, stick with Photoshop. Compositor converts imported Smart Objects to pixels.",
    feedback:
      "Eight issue reports can flag problems to check. They can’t tell us whether most people like the app, so we’ve left the user grade open.",
  },
] as const;

export type Review = (typeof reviews)[number];
export function reviewFor(id: string | undefined) {
  return reviews.find((review) => review.id === id);
}
export const reviewCopy = {
  link: "Read the review and benchmarks",
  guide: "Compare free Photoshop alternatives",
  original: "When to keep Photoshop",
  keep: "If a designer needs to replace a Smart Object or run your action set, keep the Photoshop master. This matters for Curves in Compositor too. Its PSD writer leaves out adjustment layers.",
  other: "Other editors worth considering",
  outside: "We haven’t scored these editors in this comparison.",
  choices: [
    [
      "Photopea",
      "https://www.photopea.com/",
      "for editing in a browser without installing anything",
    ],
    ["Krita", "https://krita.org/en/", "for drawing and digital painting"],
    [
      "GIMP",
      "https://www.gimp.org/",
      "for photo editing on Linux, macOS or Windows",
    ],
  ],
  proof: "See the steps and pixel counts",
  voice: "What users like and where they get stuck",
  methodology: "How we grade",
  scope:
    "Only categories with enough evidence count toward the overall grade. When one is missing, the others carry more weight. Compare the individual results before you compare the totals.",
  cost: "What does it cost?",
  plans:
    "PhotoCraft and Compositor are free. Adobe’s Photography plan includes Photoshop and Lightroom for $19.99 a month on an annual US plan, billed monthly. If you keep that plan for Lightroom, switching editors saves you nothing. Prices checked in December 2026.",
  source: "Source code",
  untested: "We haven’t tested healing, cloning or pen pressure.",
  clone: "One artist missed live feedback from the Clone Stamp.",
  reader: "What happens when you open a PSD?",
  caveat:
    "We saw eight layers in our large Mac test. How well does that generalize? In a separate test, the PSD reader at commit cabf6f4b decoded 23 of 26 files and rejected all three 32-bit images. That check stopped before displaying those files. Open a copy of your own template and check both the picture and the layers you need to edit.",
  read: "Read the PSD test",
};
