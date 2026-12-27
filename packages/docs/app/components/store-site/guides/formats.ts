// i18n-raw-literal-disable-file: English comparison guides only.
type Files = {
  format: string;
  /** The original saves people’s work in this format, so it counts as 100 there. */
  own: boolean;
  /** Why the original counts as 100, where the usual sentence doesn’t fit. */
  reason?: string;
  /** What we open in the other apps when they can’t read the original’s files. */
  tested?: string;
};
export const comparedFiles: Partial<Record<string, Files>> = {
  acrobat: {
    format: "PDF",
    own: true,
    reason: "Adobe created PDF, so we count Acrobat’s Compatibility as 100.",
  },
  "ableton-live": { format: ".als", own: true },
  "after-effects": { format: "AEP", own: true },
  "apple-notes": { format: "Markdown", own: false },
  audition: { format: "WAV", own: false },
  autocad: { format: "DWG", own: true },
  capcut: { format: "video", own: false },
  "dbdiagram-io": { format: "DBML", own: true },
  excel: { format: "XLSX", own: true },
  figma: { format: ".fig", own: true },
  "final-cut-pro": { format: "FCPXML", own: true },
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
  tinypng: { format: "images", own: false },
  tldraw: { format: ".tldr", own: true },
  todoist: { format: "CSV", own: false },
  typora: { format: "Markdown", own: false },
  word: { format: "DOCX", own: true },
};

const possessive = (name: string) =>
  name.replace(/^(Adobe|Microsoft) /, "") + (name.endsWith("s") ? "’" : "’s");

// What belongs to the original app, even when its export is a shared format.
const work: Partial<Record<string, string>> = {
  amplitude: "Dashboards",
  "apple-notes": "Notes",
  audition: "Multitrack sessions",
  capcut: "Video projects",
  chatgpt: "Conversations",
  "claude-code": "Coding sessions",
  conductor: "Workspaces",
  cursor: "Editor settings",
  datagrip: "Data source settings",
  dropbox: "Synced folders",
  finder: "Folder views",
  gmail: "Mail labels",
  "google-calendar": "Calendars",
  "google-chrome": "Browser profiles",
  "google-docs": "Documents",
  "google-photos": "Albums",
  "google-sheets": "Spreadsheets",
  granola: "Meeting notes",
  lightroom: "Photo edits",
  loom: "Recordings",
  lucidchart: "Diagrams",
  manus: "Tasks",
  midjourney: "Generated images",
  miro: "Boards",
  notion: "Pages",
  onenote: "Notebooks",
  outlook: "Mail folders",
  pitch: "Presentations",
  superhuman: "Split inboxes",
  tableplus: "Saved connections",
  todoist: "Task lists",
  typora: "Editor preferences",
  "vs-code": "Editor profiles",
  warp: "Terminal settings",
};

/** Only the original row gets this credit, never a ranked alternative. */
export function standardFor(slug: string, name: string) {
  const files = comparedFiles[slug];
  if (!files?.own) {
    const subject = work[slug];
    if (!subject) return;
    return `${subject} are ${possessive(name)} own, so we count its Compatibility as 100. We didn’t test compatibility separately.`;
  }
  const reason =
    files.reason ??
    `${files.format} is ${possessive(name)} own format, so we count its Compatibility as 100.`;
  return reason + " We didn’t test compatibility separately.";
}
