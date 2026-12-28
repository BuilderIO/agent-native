import type { useT } from "@agent-native/core/client/i18n";

import enUS from "../../i18n/en-US";
import { isPaused } from "./store-content";
import { storeDestination } from "./store-destination";
import { offersMods } from "./store-mods-data";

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

type Translate = ReturnType<typeof useT>;

export function modIntro(appId: string, name: string, t?: Translate) {
  if (!offersMods(appId)) return "";
  if (modTarget(appId))
    return t
      ? t("reviewMods.modIntroTarget", { name })
      : enUS.reviewMods.modIntroTarget.replace("{{name}}", name);
  return t
    ? t("reviewMods.modIntroExisting")
    : enUS.reviewMods.modIntroExisting;
}

export function listingModIntro(
  appId: string,
  name: string,
  pausedNote?: string,
  t?: Translate,
) {
  const intro = modIntro(appId, name, t);
  if (intro) return intro;
  const base = t
    ? t("reviewMods.modIntroPaused")
    : enUS.reviewMods.modIntroPaused;
  if (isPaused(appId)) return [base, pausedNote].filter(Boolean).join(" ");
  if (!modTarget(appId)) return base;
  return t
    ? t("reviewMods.modIntroUnavailable", { name })
    : enUS.reviewMods.modIntroUnavailable.replace("{{name}}", name);
}
