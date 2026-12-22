// i18n-raw-literal-disable-file: English comparison guides only.
type Files = {
  format: string;
  /** The original saves people’s work in this format, so it sets the standard. */
  own: boolean;
  /** Why the original sets the standard, where the usual sentence doesn’t fit. */
  reason?: string;
  /** What we open in the other apps when they can’t read the original’s files. */
  tested?: string;
};
export const comparedFiles: Partial<Record<string, Files>> = {
  acrobat: {
    format: "PDF",
    own: true,
    reason:
      "Adobe created PDF, so Acrobat is the standard we compare the others with.",
  },
  "ableton-live": { format: ".als", own: true },
  "after-effects": { format: "AEP", own: true },
  "apple-notes": { format: "Markdown", own: false },
  audition: { format: ".sesx", own: true },
  autocad: { format: "DWG", own: true },
  capcut: { format: "video", own: false },
  "dbdiagram-io": { format: "DBML", own: true },
  dropbox: { format: "any file", own: false },
  excel: { format: "XLSX", own: true },
  figma: { format: ".fig", own: true },
  "final-cut-pro": { format: "FCPXML", own: true },
  finder: { format: "any file", own: false },
  gmail: { format: "email", own: false },
  "google-calendar": { format: "ICS", own: false },
  "google-docs": { format: "DOCX", own: false },
  "google-photos": { format: "photos", own: false },
  "google-sheets": { format: "XLSX", own: false },
  illustrator: { format: "AI", own: true },
  indesign: { format: "INDD", own: true },
  lightroom: { format: "camera RAW", own: false },
  loom: { format: "video", own: false },
  lucidchart: { format: "SVG", own: false },
  miro: { format: "SVG", own: false },
  notion: { format: "Markdown", own: false },
  omnigraffle: { format: ".graffle", own: true },
  onenote: { format: "PDF", own: false },
  outlook: { format: "email", own: false },
  photoshop: { format: "PSD", own: true },
  pitch: { format: "PPTX", own: false },
  pixelmator: { format: "PXD", own: true },
  powerpoint: { format: "PPTX", own: true },
  "premiere-pro": {
    format: "PRPROJ",
    own: true,
    tested: "Final Cut Pro 7 XML",
  },
  sibelius: { format: ".sib", own: true, tested: "MusicXML" },
  solidworks: { format: "SLDPRT", own: true, tested: "STEP" },
  "substance-3d-designer": { format: "SBS", own: true },
  "substance-3d-painter": { format: "SPP", own: true },
  superhuman: { format: "email", own: false },
  tinypng: { format: "images", own: false },
  tldraw: { format: ".tldr", own: true },
  todoist: { format: "CSV", own: false },
  typora: { format: "Markdown", own: false },
  word: { format: "DOCX", own: true },
};

const possessive = (name: string) =>
  name.replace(/^(Adobe|Microsoft) /, "") + (name.endsWith("s") ? "’" : "’s");

/** Why the original gets an A we didn’t measure, or nothing if it doesn’t. */
export function standardFor(slug: string, name: string) {
  const files = comparedFiles[slug];
  if (!files?.own) return;
  const reason =
    files.reason ??
    `${files.format} is ${possessive(name)} own format, so it’s the standard we compare the others with.`;
  return reason + " We didn’t measure it.";
}
