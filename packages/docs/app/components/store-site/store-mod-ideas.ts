import { isPaused } from "./store-content";
import { storeDestination } from "./store-destination";
import { offersMods } from "./store-mods-data";

// i18n-raw-literal-disable-file: English guides and reviews only.

// Desktop's Make a mod accepts source-editable editors and T3 Code.
// Other catalog entries can install packaged mods but need the app picker.
const modEditors = new Set([
  "actual-budget",
  "opendaw",
  "figcraft",
  "photocraft",
  "pdfcraft",
  "deckcraft",
  "wordcraft",
  "designcraft",
  "cadcraft",
  "filmcraft",
  "soundcraft",
  "materialcraft",
  "effectcraft",
  "gridcraft",
  "notecraft",
  "mailcraft",
  "vectorcraft",
  "lightcraft",
  "solidcraft",
  "texturecraft",
  "excalidraw",
  "squoosh",
  "super-productivity",
  "hyperframes",
  "posthog",
  "opencode",
  "openpencil",
  "opendesign",
  "openslide",
  "presenton",
  "pireel",
  "jspaint",
  "univer",
  "t3",
]);

/** The app Desktop opens for a new mod, when it can edit that app's code. */
export const modTarget = (appId: string) =>
  modEditors.has(appId)
    ? storeDestination({ type: "app", id: appId })
    : undefined;

/** A change someone could ask for, to finish “such as …”. */
const ideas: Partial<Record<string, string>> = {
  appflowy: "a board that turns cards red as their due date gets close",
  audacity:
    "a button that plays the two seconds around every edit, one after another",
  brave: "a command to group open tabs by website",
  cadcraft:
    "a warning when a dimension’s text doesn’t match its measured length",
  calendar:
    "a reminder to leave travel time between meetings in different buildings",
  clips: "a button that turns selected transcript lines into a shorter clip",
  "code-server": "a list of every TODO comment in the project, grouped by file",
  comfyui:
    "a gallery that shows each image with its prompt and seed underneath",
  compositor:
    "a warning when a headline is cut off at the edge of its text box",
  dbeaver: "a count of empty values at the top of each result column",
  deckcraft: "a slide sorter badge for slides with no speaker notes",
  designcraft:
    "a highlight on paragraphs that end with one short word on its own line",
  drawdb:
    "a button that adds created and updated dates to every selected table",
  effectcraft: "a shortcut to stagger selected layers by three frames",
  excalidraw: "a button that numbers selected boxes from left to right",
  figcraft: "a list of buttons that use different corner radii",
  filmcraft: "a button that adds your usual intro and end card",
  ghostty: "a tab color that warns you when connected to a production server",
  graphviz: "a switch to hide nodes with no connections",
  gridcraft: "a button that saves each region’s rows as a separate workbook",
  helio: "a shortcut to turn a selected melody into a round",
  hyperframes: "a timeline marker wherever captions overlap a title",
  immich: "a badge on photos you haven’t added to an album yet",
  lightcraft:
    "a counter showing how many photos in the shoot you haven’t rated yet",
  mail: "a reminder when you mention an attachment but leave it out",
  mailcraft:
    "a label showing how many days each message has waited for a reply",
  materialcraft:
    "a preview of the material on a sphere, a cube and a flat wall at once",
  memos: "a weekly digest of notes with a particular tag",
  mermaid: "a search box that highlights matching boxes in a large diagram",
  musescore: "a marker wherever a wind player has eight bars without a rest",
  notecraft: "a word count for the page and for the text you’ve selected",
  "open-webui":
    "a meter that shows when a long chat is close to the model’s limit",
  openclaw: "a list of files changed during the current session",
  opencode: "a running count of tests passed after each edit",
  opendaw: "a shortcut to fade both ends of each selected clip",
  openpencil: "a list of text layers that still say “Lorem ipsum”",
  openslide: "a warning when a slide uses more than two fonts",
  pdfcraft: "a badge on scanned pages that have no searchable text",
  photocraft:
    "a warning when you export with a layer named Proof still visible",
  posthog: "a gray band behind weekends on your daily charts",
  rustyfiles: "a button that saves the filenames in a folder as a spreadsheet",
  solidcraft: "a warning when a hole sits too close to an edge",
  soundcraft: "a button that gives every drum track the same color",
  squoosh: "a button that adds your logo to the corner of a photo",
  stackedit: "a running word count for the section under each heading",
  "super-productivity": "a daily total of time spent on unplanned tasks",
  svgedit: "a button to center the drawing inside a square icon",
  syncthing: "a list of folders that haven’t synced since yesterday",
  t3: "a filter for conversations that changed files in the current project",
  texturecraft: "a small second view that shows the model from farther away",
  univer: "a button that rounds selected prices up to end in .99",
  vectorcraft: "a shortcut to distribute selected shapes around a circle",
  wordcraft: "a list of headings that have no text beneath them",
  zed: "a shortcut to open the test beside the file it covers",
  zen: "a sidebar group for tabs you opened from the same page",
};

/** How to change one app, on its review and on its guide. Empty until a mod is out. */
export function modIntro(appId: string, name: string) {
  if (!offersMods(appId)) return "";
  const idea = ideas[appId] ? ", such as " + ideas[appId] : "";
  return modTarget(appId)
    ? `In the Agent-Native desktop app, you can ask AI for changes to ${name}${idea}. To use an existing mod, open one below and get it from its page. Both need an AI account connected to the app.`
    : "Open a mod below and get it in the Agent-Native desktop app. You’ll need an AI account connected to the app.";
}

/** Note above an app’s mods on its Store listing, including apps whose mods aren’t released yet. */
export function listingModIntro(
  appId: string,
  name: string,
  pausedNote?: string,
) {
  const intro = modIntro(appId, name);
  if (intro) return intro;
  if (isPaused(appId))
    return (
      "Mods run in the Agent-Native desktop app with an AI account connected." +
      (pausedNote ? " " + pausedNote : "")
    );
  const idea = ideas[appId] ? ", such as " + ideas[appId] : "";
  return modTarget(appId)
    ? `In the Agent-Native desktop app, you can ask AI for changes to ${name}${idea}, with an AI account connected. The mods below aren’t available to install yet.`
    : "Mods run in the Agent-Native desktop app with an AI account connected.";
}
