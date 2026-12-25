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
  filmcraft: "a button that adds your usual intro and end card",
};

/** What mods can do for one app, on its review and on its guide. */
export function modIntro(appId: string, name: string) {
  if (!offersMods(appId)) return `Mods change how ${name} looks and works.`;
  const idea = ideas[appId] ? ", such as " + ideas[appId] : "";
  return modTarget(appId)
    ? `**${name} is infinitely customizable.** Describe any change in the Agent-Native desktop app${idea}, and it edits ${name}’s code for you. You can also start with a ready-made mod.`
    : `**You can change how ${name} looks and works.** Describe what you want in the Agent-Native desktop app${idea}, or start with a ready-made mod.`;
}
