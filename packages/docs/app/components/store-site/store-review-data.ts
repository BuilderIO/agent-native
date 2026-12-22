// The comparison and the individual reviews use the same test records.
// These notes explain how those results affect a particular job.
export const reviews = [
  {
    id: "photocraft",
    name: "PhotoCraft",
    path: "/apps/reviews/photocraft/",
    title: "PhotoCraft review: Can it replace Photoshop?", // i18n-ignore: English editorial edition only.
    description: // i18n-ignore: English editorial edition only.
      "Open PhotoCraft and you might reach for your favorite Photoshop shortcut without thinking. How long does that feeling last? We put both editors to work on everything from landscape photos to a layered travel poster.",
    edition: "Tested December 2026 · PhotoCraft 0.24.6 for Mac · Early alpha",
    launch:
      "PhotoCraft reached the Open dialog in about a second. Photoshop took about four seconds, including the time to dismiss a low scratch space warning every time. We’d retest with more free space before calling that gap typical.",
    speed:
      "Both editors took about four tenths of a second to show the image. After the last click on Save, Photoshop wrote the PNG in roughly half the time. All six exports matched the original pixels.",
    choice: "A free, open-source alternative to Photoshop",
    reason:
      "PhotoCraft will feel familiar if you spend your day in Photoshop. Its tools, keyboard shortcuts and layer controls cover much of the same ground. Photoshop plug-ins are the biggest exception.",
    image: "/store-preview/samples/lake-photocraft.webp",
    alt: "An alpine lake photo open in PhotoCraft with the Layers panel visible",
    headline: "How much Photoshop muscle memory carries over?",
    body: "Enough that you can get straight to work. The toolbar runs down the left, the layer stack sits on the right, and the **familiar shortcuts for the brush and move tools** carry over. The difference is in the smaller movements. PhotoCraft puts **Curves right above the layers**. On a laptop that saves a little space, though it leaves less room to see a long stack of adjustments.",
    result:
      "Masks stay editable in a saved PhotoCraft project. If you cut away too much hair today, you can bring it back tomorrow without starting over.",
    snag: "The one snag was the preview. Sometimes a hidden mask still appeared to be cutting out part of the picture. The export was correct and reopening the project refreshed the canvas.",
    proof: "painting-on-a-saved-photocraft-mask",
    comparison: "Features",
    tradeoff:
      "Curves, masks and blend modes cover most everyday color work. **Automation is where the switch gets harder.** Photoshop plug-ins won’t load, and an action can stop partway through if it calls a command PhotoCraft doesn’t support.",
    takeaway:
      "We’d switch to **PhotoCraft for everyday photo editing**, especially if the finished image is what you deliver. We’d keep Photoshop for a studio that relies on shared templates, custom actions or plug-ins. A free editor gets expensive quickly if you have to rebuild the same effect on every job.",
    feedback:
      "The sentiment grade uses 77 Reddit reports, most from one community. We also read 28 Hacker News reports. That sample falls below our minimum of 40 per source.",
  },
  {
    id: "compositor",
    name: "Compositor",
    path: "/apps/reviews/compositor/",
    title: "Compositor review: A free Mac photo editor compared with Photoshop", // i18n-ignore: English editorial edition only.
    description: // i18n-ignore: English editorial edition only.
      "Compositor puts a familiar set of photo editing tools in a much simpler Mac workspace. How much can you strip away from Photoshop before you miss it? We tried both with photos, graphics and complex Photoshop files.",
    edition:
      "Tested December 2026 · Compositor 1.9.5 · Apple silicon, macOS 26 or later",
    launch:
      "Compositor reached the Open dialog in 1.2 seconds. Photoshop took about four seconds, including a low scratch space warning on each launch. We’d retest with more free space before calling that gap typical.",
    speed:
      "Compositor took about 1.2 seconds to show the PSD, roughly three times as long as Photoshop. It kept all eight layers and exported a pixel-perfect PNG of that file. More complex artwork gave us a different result.",
    choice: "A free, open-source Photoshop alternative for Mac",
    reason:
      "Compositor takes a more Mac-like approach. There’s less to learn around the canvas, and its own projects keep text and images easy to revise. You’ll need Apple silicon and macOS 26 or later.",
    image: "/store-preview/samples/lake-compositor.webp",
    alt: "The alpine lake photograph open in Compositor with the toolbar and Layers panel visible",
    headline: "How does Compositor feel next to Photoshop?",
    body: "Compositor gives **the photo more room**. There’s a familiar strip of tools on the left and a layer stack on the right, but far fewer panels competing for space. The **options above the canvas change with the tool**, so type size and alignment are right above a selected headline.",
    result:
      "Moving artwork around a poster feels much like working in Photoshop. It’s easy to pick out the sun in the Layers panel. Just remember to use Import for a PSD. The regular Open dialog wouldn’t let us choose one.",
    snag: "The difference shows up with more complicated designs. Compositor imported a template with all 12 Smart Objects flattened into ordinary image layers. You can reposition the artwork, but replacing a logo across a set of mockups becomes a manual job.",
    proof: "changing-a-word-in-a-saved-compositor-project",
    comparison: "Features",
    tradeoff:
      "Compositor covers type, layers, masks and color adjustments. **The file format matters when you share the design.** A Photoshop copy turns text into pixels and leaves out adjustment layers, including Curves.",
    takeaway:
      "**Compositor makes sense for Mac users who design their own graphics.** For a podcast cover or tour poster, you can keep one editable project and export a fresh image for each release. We’d steer clear of Compositor for client PSDs. Even when every layer was present, the color or lettering could change enough to spoil the design.",
    feedback:
      "Compositor’s grade covers features, file speed and development. Its PSD reader decoded 23 of 26 files, but we haven’t compared all those images with Photoshop’s output. We left compatibility and user sentiment ungraded because the image comparisons and independent reports are too limited.",
  },
] as const;

export type Review = (typeof reviews)[number];
export function reviewFor(id: string | undefined) {
  return reviews.find((review) => review.id === id);
}
export const reviewCopy = {
  related: "Related guides", // i18n-ignore: English editorial reviews and their Markdown mirrors only.
  link: "Read the review and benchmarks", // i18n-ignore: Only English listings and comparisons link to the reviews.
  guide: "Compare free Photoshop alternatives",
  original: "When to keep Photoshop",
  keep: "If a designer needs to replace a Smart Object or run your action set, keep the Photoshop master. This matters for Curves in Compositor too. Its PSD writer leaves out adjustment layers.",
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
  ] as const,
  proof: "See the editing results",
  voice: "What users say",
  methodology: "How we grade",
  scope:
    "Only categories with enough evidence count toward the overall grade. When one is missing, the others carry more weight. Compare the individual results before you compare the totals.",
  cost: "What does it cost?",
  plans:
    "Adobe’s Photography plan includes Photoshop and Lightroom for $19.99 a month on an annual US plan, billed monthly. If you keep that plan for Lightroom, switching editors saves you nothing. Prices checked in December 2026.",
  source: "Source code",
  reader: "Sharing files with Photoshop",
  caveat:
    "A PSD can keep the pieces of a design separate and still lose the work behind them. Photoshop saw six layers in the returned poster, but the city name was now a picture. A colleague could move it, yet fixing the missing letter meant setting the type again. Keep a Compositor project for revisions and send a PNG when the client only needs the finished design.",
  read: "See how Compositor handles PSD files",
};
