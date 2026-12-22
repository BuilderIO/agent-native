// The comparison and the individual reviews use the same test records.
// These notes explain how those results affect a particular job.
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
