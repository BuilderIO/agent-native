// i18n-raw-literal-disable-file: Names of makers and authors.
import { publisherScreens } from "../store-interface-sources";
import type { Credit, Inline } from "./types";
import { libraryOfCongress, works } from "./works";

/** A few words for a picture that would mislead without them. */
export type PictureNote =
  | "store.openCodeFiles"
  | "store.t3Tests"
  | "store.exampleAnswer"
  | "store.modDetail.spedUp";
type PictureCredit = { credits: Credit[]; note?: PictureNote };

/**
 * What a picture or clip shows under it, by its address. Most need nothing.
 * A maker's own picture and a license that asks for credit get the name, and a
 * note is only for a picture that would mislead without it.
 */
const pictures = new Map<string, PictureCredit>();
function credit(credits: Credit | Credit[], ...files: string[]) {
  for (const file of files) pictures.set(file, { credits: [credits].flat() });
}
function note(text: PictureNote, ...files: string[]) {
  for (const file of files)
    pictures.set(file, {
      credits: pictures.get(file)?.credits ?? [],
      note: text,
    });
}

credit(
  {
    text: "Defender by Romain Guy (cropped and resized)",
    href: "https://commons.wikimedia.org/wiki/File:Defender_-_Flickr_-_romainguy.jpg",
    license: {
      name: "CC0",
      href: "https://creativecommons.org/publicdomain/zero/1.0/",
    },
  },
  "/store-preview/mods/photocraft-turbo.mp4",
  "/store-preview/mods/photocraft-turbo.webp",
  "/store-preview/mods/photocraft-turbo-action.webp",
);
credit(
  {
    text: "Foyer video by @_spacepi (excerpt)",
    href: "https://x.com/_spacepi/status/2138711609396941103",
  },
  "/store-preview/mods/foyer.mp4",
);
credit(
  {
    text: "J3 Code video by @worlz_ (excerpt)",
    href: "https://x.com/worlz_/status/2138319201064419771",
  },
  "/store-preview/mods/j3-code.mp4",
  "/store-preview/mods/workspace-panel.mp4",
  "/store-preview/mods/image-switcher.mp4",
);
credit(
  ["02", "09", "05"].map((number) => ({
    text: "Ocean surface waves " + number + " by Mostafameraji (trimmed)",
    href:
      "https://commons.wikimedia.org/wiki/File:Ocean_surface_waves_" +
      number +
      ".ogv",
    license: {
      name: "CC0",
      href: "https://creativecommons.org/publicdomain/zero/1.0/",
    },
  })),
  "/store-preview/guides/concat-review/concat-join-clips.mp4",
  "/store-preview/guides/concat-review/concat-join-clips.png",
);
credit(
  {
    text: "Blue Flower by The People's Internet (resized and cropped)",
    href: "https://commons.wikimedia.org/wiki/File:Blue_Flower_Transparent_Background.png",
    license: {
      name: "CC0 1.0",
      href: "https://creativecommons.org/publicdomain/zero/1.0/",
    },
  },
  "/store-preview/guides/squoosh/squoosh-transparent.mp4",
  "/store-preview/guides/squoosh/squoosh-transparent.webp",
);
credit(
  {
    text: "Heceta Head Light by Anita Ritenour (resized and cropped)",
    href: "https://commons.wikimedia.org/wiki/File:Heceta_Head_Light_-_middle_distance.jpg",
    license: {
      name: "CC BY 2.0",
      href: "https://creativecommons.org/licenses/by/2.0/",
    },
  },
  "/store-preview/guides/squoosh/squoosh-resize-clip.mp4",
  "/store-preview/guides/squoosh/squoosh-resize-clip.webp",
);
credit(
  {
    text: "Heceta Head Lighthouse by Lisa Andres (resized and cropped)",
    href: "https://commons.wikimedia.org/wiki/File:Heceta_Head_Lighthouse,_Oregon_(1344603739).jpg",
    license: {
      name: "CC BY 2.0",
      href: "https://creativecommons.org/licenses/by/2.0/",
    },
  },
  "/store-preview/guides/squoosh/squoosh-quality.mp4",
  "/store-preview/guides/squoosh/squoosh-quality.webp",
);
credit(
  [works.halfDome, works.yosemitePark],
  "/store-preview/apps/zen-clip.mp4",
  "/store-preview/apps/zen-clip.webp",
);
credit(
  {
    text: "Wikivoyage, Ximonic, Inkey, Lukas Beck, Marcok, Yasiruae, ויקיג'אנקי and Thomas Shahan",
    href: "/store-preview/apps/CREDITS.txt",
  },
  "/store-preview/guides/brave/brave-vertical-tabs.mp4",
  "/store-preview/guides/brave/brave-vertical-tabs.webp",
);
credit(works.photosynthesis, "/store-preview/apps/brave.webp");
credit(
  {
    text: "Wikivoyage, Ximonic, Inkey and Lukas Beck",
    href: "/store-preview/apps/CREDITS.txt",
  },
  "/store-preview/apps/brave-clip.webp",
);
credit(
  {
    text: "Wikivoyage, Ximonic, Inkey, Lukas Beck, Nick Csakany and Marcok",
    href: "/store-preview/apps/CREDITS.txt",
  },
  "/store-preview/apps/brave-clip.mp4",
);
credit(
  {
    text: "Foggy Mountains.jpg by Mr. Waleed Ahmed Khan, edited in PhotoCraft",
    href: "https://commons.wikimedia.org/wiki/File:Foggy_Mountains.jpg",
    license: {
      name: "CC BY-SA 3.0",
      href: "https://creativecommons.org/licenses/by-sa/3.0/",
    },
  },
  "/store-preview/apps/photocraft-clip.mp4",
  "/store-preview/apps/photocraft-clip.webp",
);
credit(
  {
    text: "Cathedral photograph by Wilfredo Rodríguez",
    href: "https://commons.wikimedia.org/wiki/File:Catedral_da_S%C3%A9_em_S%C3%A3o_Paulo.jpg",
    license: {
      name: "CC0 1.0",
      href: "https://creativecommons.org/publicdomain/zero/1.0/",
    },
  },
  "/store-preview/guides/indesign/magazine-spread.webp",
);
credit(
  {
    text: "Hannes Röst",
    href: "https://commons.wikimedia.org/wiki/File:Fronalpstock_big.jpg",
    license: {
      name: "CC BY-SA 3.0",
      href: "https://creativecommons.org/licenses/by-sa/3.0/",
    },
  },
  "/store-preview/guides/originals/tinypng.jpg",
);
credit(
  { text: "dbdiagram.io", href: "https://dbdiagram.io/" },
  "/store-preview/guides/dbdiagram-io/diagram-dbdiagram.webp",
);
credit(
  { text: "Ableton", href: "https://www.ableton.com/en/press/" },
  "/store-preview/guides/ableton-live/ableton-live-main.webp",
);
credit(
  { text: "PdfCraft", href: "https://github.com/storytold/pdfcraft" },
  "/store-preview/mods/pdfcraft-agent-mentions.mp4",
  "/store-preview/mods/pdfcraft-agent-mentions-result.webp",
);
credit(
  {
    text: "Adobe",
    href: "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/home",
  },
  "/store-preview/guides/substance-3d-designer/stone-designer.webp",
);
credit(
  {
    text: "Adobe",
    href: "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/home",
  },
  "/store-preview/guides/substance-3d-painter/paint-machine-painter.webp",
);
credit(
  {
    text: "Adobe",
    href: "https://www.adobe.com/products/photoshop-lightroom.html",
  },
  "/store-preview/guides/lightroom/anywhere-lightroom.webp",
  "/store-preview/guides/lightroom/culling-lightroom.webp",
);
credit(
  { text: "Amplitude", href: "https://amplitude.com/session-replay" },
  "/store-preview/guides/posthog/replay-amplitude.webp",
);
credit(
  { text: "Amplitude", href: "https://amplitude.com/web-analytics" },
  "/store-preview/guides/posthog/funnel-amplitude.webp",
);
credit(
  {
    text: "PostHog demo project, captured on our own server",
    href: "https://posthog.com/docs/product-analytics/dashboards",
  },
  "/store-preview/guides/amplitude/funnel-posthog.webp",
);
credit(
  {
    text: "PostHog demo project, captured on our own server",
    href: "https://posthog.com/docs/product-analytics/dashboards",
  },
  "/store-preview/guides/posthog/dashboard-posthog.webp",
);
credit(
  {
    text: "PostHog, running locally on sample data",
    href: "https://posthog.com/docs/experiments/analyzing-results",
  },
  "/store-preview/guides/posthog/posthog-experiment.png",
);
credit(
  {
    text: "Anthropic",
    href: "https://claude.com/resources/articles/preview-review-and-merge-with-claude-code",
  },
  "/store-preview/guides/opencode-review/claude-code-review.webp",
);
credit(
  { text: "Anthropic", href: "https://code.claude.com/docs/en/agent-view" },
  "/store-preview/guides/claude-code/claude-code-sessions.webp",
);
credit(
  { text: "Anthropic", href: "https://code.claude.com/docs/en/vs-code" },
  "/store-preview/guides/claude-code/claude-code-editor.webp",
);
credit(
  { text: "ArmorPaint (ArmorTools)", href: "https://armorpaint.org/" },
  "/store-preview/guides/substance-3d-painter/dragon-ship-armorpaint.webp",
  "/store-preview/guides/substance-3d-painter/pilot-suit-armorpaint.webp",
);
credit(
  {
    text: "Autodesk",
    href: "https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-MAC-WhatsNew/files/GUID-81FF4C76-6077-4D2B-9081-250BDBEA645D.htm",
  },
  "/store-preview/guides/autocad/office-plan-autocad.webp",
);
credit(
  {
    text: "Avid",
    href: "https://resources.avid.com/SupportFiles/Sibelius/2025.10/Whats_New_in_Sibelius.pdf",
  },
  "/store-preview/guides/sibelius-alternatives/sibelius-ultimate-main.webp",
);
credit(
  { text: "CapCut", href: "https://www.capcut.com/" },
  "/store-preview/guides/capcut/captions-capcut-by-capcut.webp",
  "/store-preview/guides/capcut/editor-capcut-by-capcut.webp",
);
credit(
  works.desertBus,
  "/store-preview/guides/comfyui/comfyui-masked-before.webp",
);
credit(
  [
    works.desertBus,
    {
      text: "Bus repainted with local ComfyUI SD 1.5 inpainting",
      href: "https://www.comfy.org/",
    },
  ],
  "/store-preview/guides/comfyui/comfyui-masked-after.webp",
);
credit(
  {
    text: "ComfyUI inpainting workflow run on our own computer",
    href: "https://www.comfy.org/",
  },
  "/store-preview/guides/comfyui/comfyui-ui-workflow.webp",
);
credit(
  { text: "Conductor", href: "https://www.conductor.build/" },
  "/store-preview/guides/conductor/conductor-workspace.webp",
);
credit(
  { text: "Conductor", href: "https://www.conductor.build/changelog" },
  "/store-preview/guides/conductor/conductor-artifact.webp",
);
credit(
  { text: "Cursor (Anysphere)", href: "https://cursor.com/blog/cursor-3" },
  "/store-preview/guides/cursor/c-cur-changes.webp",
  "/store-preview/guides/zed-review/cursor-agents.webp",
);
credit(
  { text: "Cursor (Anysphere)", href: "https://cursor.com/changelog/2-3" },
  "/store-preview/guides/cursor/c-cur-editor.webp",
);
credit(
  { text: "Cursor (Anysphere)", href: "https://cursor.com/changelog/3-0" },
  "/store-preview/guides/cursor/c-cur-main.webp",
);
credit(
  {
    text: "Dassault Systèmes",
    href: "https://blogs.solidworks.com/products/solidworks/whats-new-in-solidworks-2026-design",
  },
  "/store-preview/guides/solidworks/control-panel-solidworks.webp",
  "/store-preview/guides/solidworks/wiring-solidworks.webp",
);
credit(
  {
    text: "Dropbox",
    href: "https://learn.dropbox.com/video-library/add-dropbox-to-file-explorer",
  },
  "/store-preview/guides/dropbox/dropbox-files.webp",
);
credit(
  {
    text: "Dropbox",
    href: "https://learn.dropbox.com/video-library/make-dropbox-files-available-offline",
  },
  "/store-preview/guides/dropbox/dropbox-online-only.webp",
);
credit(
  { text: "Dropbox", href: "https://www.dropbox.com/desktop" },
  "/store-preview/guides/dropbox/dropbox-menu.webp",
);
credit(
  { text: "Dropbox", href: "https://www.dropbox.com/features/sync" },
  "/store-preview/guides/dropbox/dropbox-restore.webp",
);
credit(
  { text: "Google", href: "https://workspace.google.com/products/docs/" },
  "/store-preview/guides/google-docs/assign-comment-google-docs.webp",
  "/store-preview/guides/google-docs/editor-google-docs.webp",
  "/store-preview/guides/google-docs/sharing-google-docs.webp",
  "/store-preview/guides/google-docs/version-history-google-docs.webp",
  "/store-preview/guides/google-docs/working-together-google-docs.webp",
);
credit(
  { text: "Google", href: "https://workspace.google.com/products/gmail/" },
  "/store-preview/guides/gmail-alternatives/gmail-compose-by-google.webp",
);
credit(
  {
    text: "Google",
    href: "https://workspace.google.com/resources/appointment-scheduling/",
  },
  "/store-preview/guides/google-calendar-alternatives/google-calendar-booking-schedule-by-google.webp",
  "/store-preview/guides/google-calendar-alternatives/google-calendar-booking-setup-by-google.webp",
  "/store-preview/guides/google-calendar-alternatives/google-calendar-conflict-check-by-google.webp",
);
credit(
  { text: "Google", href: "https://www.google.com/photos/about/" },
  "/store-preview/guides/google-photos/documents-google-photos.webp",
  "/store-preview/guides/google-photos/home-google-photos.webp",
  "/store-preview/guides/google-photos/phone-google-photos.webp",
);
credit(
  { text: "Immich", href: "https://immich.app/" },
  "/store-preview/guides/immich/faces-immich.webp",
  "/store-preview/guides/immich/phone-backup-immich.webp",
);
credit(
  { text: "LibreCAD", href: "https://librecad.org/" },
  "/store-preview/guides/librecad/librecad-island-clip.mp4",
  "/store-preview/guides/librecad/librecad-island-clip.webp",
);
credit(
  { text: "Manus", href: "https://manus.im/blog/introducing-manus-flex" },
  "/store-preview/guides/manus/manus-models.webp",
);
credit(
  { text: "Manus", href: "https://manus.im/docs/automations" },
  "/store-preview/guides/manus/manus-schedule.webp",
);
credit(
  { text: "Manus", href: "https://manus.im/docs/features/skills" },
  "/store-preview/guides/manus/manus-skills.webp",
);
credit(
  { text: "Manus", href: "https://manus.im/docs/features/video-editor" },
  "/store-preview/guides/manus/manus-result.webp",
);
credit(
  {
    text: "Microsoft",
    href: "https://www.microsoft.com/en-us/microsoft-365/onenote/",
  },
  "/store-preview/guides/onenote/official-onenote.webp",
);
credit(
  {
    text: "Microsoft",
    href: "https://apps.apple.com/us/app/microsoft-word/id462054704?mt=12",
  },
  "/store-preview/guides/onlyoffice/comments-microsoft-word.webp",
  "/store-preview/guides/word/comments-microsoft-word.webp",
  "/store-preview/guides/word/editor-microsoft-word.webp",
  "/store-preview/guides/word/table-microsoft-word.webp",
);
credit(
  {
    text: "Notion Labs",
    href: "https://notion.notion.site/Media-Kit-205535b1d9c4440497a3d7a2ac096286",
  },
  "/store-preview/guides/notion/official-notion.webp",
);
credit(
  {
    text: "Open Slide",
    href: "https://github.com/open-slide/open-slide#readme",
  },
  "/store-preview/guides/openslide-review/agent-openslide.webp",
);
credit(
  {
    text: "OpenAI",
    href: "https://apps.apple.com/us/app/chatgpt/id6448311069",
  },
  "/store-preview/guides/chatgpt/chatgpt-images.webp",
  "/store-preview/guides/chatgpt/chatgpt-photo.webp",
);
credit(
  { text: "OpenClaw", href: "https://openclaw.ai/" },
  "/store-preview/guides/manus/openclaw-chat.webp",
  "/store-preview/guides/manus/openclaw-trip.webp",
);
credit(
  {
    text: "OpenCode (Anomaly)",
    href: "https://github.com/anomalyco/opencode/tree/dev/services/site/public/brand/screenshots",
  },
  "/store-preview/guides/claude-code/opencode-session.webp",
  "/store-preview/guides/opencode-review/opencode-changes.webp",
);
credit(
  { text: "OpenCode (Anomaly)", href: "https://opencode.ai/desktop" },
  "/store-preview/guides/opencode-review/opencode-agents.webp",
);
credit(
  { text: "T3 Tools", href: "https://t3.codes/" },
  "/store-preview/guides/conductor/t3-tablet.webp",
  "/store-preview/guides/conductor/t3-thread.webp",
);
credit(
  { text: "The Browser Company", href: "https://arc.net/" },
  "/store-preview/guides/arc/arc-library.webp",
);
credit(
  {
    text: "Image courtesy of the Omni Group",
    href: "https://www.omnigroup.com/omnigraffle",
  },
  "/store-preview/guides/graphviz-review/inspector-omnigraffle.webp",
  "/store-preview/guides/graphviz-review/process-omnigraffle.webp",
  "/store-preview/guides/omnigraffle-alternatives/inspector-omnigraffle.webp",
  "/store-preview/guides/omnigraffle-alternatives/process-omnigraffle.webp",
  "/store-preview/guides/omnigraffle-alternatives/wireframe-omnigraffle.webp",
);
credit(
  libraryOfCongress("https://www.loc.gov/item/2011630340/"),
  "/store-preview/mods/lightcraft-focus-peaking.mp4",
  "/store-preview/mods/lightcraft-focus-peaking-result.webp",
  "/store-preview/mods/vscode-canvas.webp",
  "/store-preview/mods/squoosh-presets.mp4",
  "/store-preview/mods/photocraft-check-fringes.mp4",
  "/store-preview/mods/photocraft-history-wipe.mp4",
  "/store-preview/mods/photocraft-history-wipe.webp",
  "/store-preview/apps/compositor-clip.mp4",
  "/store-preview/apps/immich-3.webp",
  "/store-preview/guides/photocraft/photocraft-brightness-clip.mp4",
  "/store-preview/guides/photocraft/photocraft-brightness-clip.webp",
);
credit(
  {
    text: "CADCraft contributors",
    href: "https://github.com/storytold/cadcraft",
  },
  "/store-preview/apps/cadcraft.webp",
  "/store-preview/apps/cadcraft-2.webp",
);
credit(
  {
    text: "DeckCraft contributors",
    href: "https://github.com/storytold/deckcraft",
  },
  "/store-preview/apps/deckcraft.webp",
);
credit(
  {
    text: "DesignCraft contributors",
    href: "https://github.com/storytold/designcraft",
  },
  "/store-preview/apps/designcraft.webp",
);
credit(
  {
    text: "FilmCraft contributors",
    href: "https://github.com/storytold/filmcraft",
  },
  "/store-preview/apps/filmcraft.webp",
  "/store-preview/apps/filmcraft-2.webp",
);
credit(
  { text: "Ghostty", href: "https://ghostty.org/" },
  "/store-preview/apps/ghostty.webp",
  "/store-preview/apps/ghostty-2.webp",
);
credit(
  {
    text: "LightCraft contributors",
    href: "https://github.com/storytold/lightcraft",
  },
  "/store-preview/apps/lightcraft-nofilmstrip.webp",
  "/store-preview/apps/lightcraft-3-nofilmstrip.webp",
);
credit(
  {
    text: "MaterialCraft contributors",
    href: "https://github.com/storytold/materialcraft",
  },
  "/store-preview/apps/materialcraft.webp",
  "/store-preview/apps/materialcraft-2.webp",
);
credit(
  {
    text: "NoteCraft contributors",
    href: "https://github.com/AlienTechSoftware/notecraft",
  },
  "/store-preview/apps/notecraft.webp",
  "/store-preview/apps/notecraft-2.webp",
);
credit(
  {
    text: "PdfCraft contributors",
    href: "https://github.com/storytold/pdfcraft",
  },
  "/store-preview/apps/pdfcraft.webp",
  "/store-preview/apps/pdfcraft-2.webp",
);
credit(
  {
    text: "PhotoCraft contributors",
    href: "https://github.com/storytold/photocraft",
  },
  "/store-preview/apps/photocraft.webp",
  "/store-preview/apps/photocraft-2.webp",
);
credit(
  {
    text: "SoundCraft contributors",
    href: "https://github.com/storytold/soundcraft",
  },
  "/store-preview/apps/soundcraft.webp",
  "/store-preview/apps/soundcraft-2.webp",
);
credit(
  {
    text: "TextureCraft contributors",
    href: "https://github.com/storytold/texturecraft",
  },
  "/store-preview/apps/texturecraft.webp",
  "/store-preview/apps/texturecraft-2.webp",
);
credit(
  {
    text: "WordCraft contributors",
    href: "https://github.com/storytold/wordcraft",
  },
  "/store-preview/apps/wordcraft.webp",
  "/store-preview/apps/wordcraft-2.webp",
);
credit(
  { text: "Zed Industries", href: "https://github.com/zed-industries/zed" },
  "/store-preview/apps/zed.webp",
);
credit(
  {
    text: "VectorCraft contributors",
    href: "https://github.com/storytold/vectorcraft/blob/v0.25.3/docs/images/shot-2-ribbons.png",
  },
  "/store-preview/apps/vectorcraft-2.webp",
);
credit(works.neonDrive, "/store-preview/apps/vectorcraft.webp");
credit(
  { text: "Zed Industries", href: "https://zed.dev/blog/parallel-agents" },
  "/store-preview/guides/cursor/c-zed-agent.webp",
  "/store-preview/guides/zed-review/zed-agents.webp",
);
credit(
  { text: "Zed Industries", href: "https://zed.dev/" },
  "/store-preview/guides/cursor/d-zed-git.webp",
  "/store-preview/guides/cursor/d-zed-conflict.webp",
);
credit(
  { text: "OpenCode (Anomaly)", href: "https://opencode.ai/" },
  "/store-preview/guides/opencode-review/opencode-model.webp",
);
credit(
  { text: "Typora", href: "https://typora.io/" },
  "/store-preview/guides/typora/official-typora.webp",
  "/store-preview/interfaces/notesui-typora.webp",
);
credit(
  { text: "MarkText", href: "https://github.com/marktext/marktext" },
  "/store-preview/guides/typora/table-marktext.webp",
);
credit(
  { text: "T3 Tools", href: "https://github.com/pingdotgg/t3code" },
  "/store-preview/guides/conductor/t3-phone.webp",
  "/store-preview/guides/t3-review/t3-commit.webp",
);
credit(
  {
    text: "MailCraft contributors",
    href: "https://github.com/UCSLabs/mailcraft",
  },
  "/store-preview/apps/mailcraft.webp",
  "/store-preview/apps/mailcraft-2.webp",
  "/store-preview/guides/outlook-alternatives/mailcraft-inbox.webp",
  "/store-preview/guides/outlook-alternatives/mailcraft-import-pst.webp",
  "/store-preview/guides/outlook-alternatives/mailcraft-calendar-week.webp",
);
credit(
  {
    text: "ArtCraft",
    href: "https://github.com/storytold/texturecraft/tree/v0.7.4/docs/images",
  },
  "/store-preview/guides/texturecraft-review/workspace-texturecraft.webp",
);
credit(
  { text: "Pitch", href: "https://pitch.com/" },
  "/store-preview/interfaces/notesui-pitch.webp",
);
credit(works.vsCode, "/store-preview/interfaces/devui-vs-code.png");
credit(
  libraryOfCongress("https://www.loc.gov/item/2013632217/"),
  "/store-preview/guides/apple-notes/notes-checklist-photo.webp",
  "/store-preview/guides/apple-notes/notes-tags-photo.webp",
);
credit(
  libraryOfCongress("https://www.loc.gov/item/2011630359/"),
  "/store-preview/guides/designcraft/coastal-light.png",
  "/store-preview/guides/lightroom/lightcraft-nightfall-clip.mp4",
);
credit(
  libraryOfCongress("/store-preview/apps/CREDITS.txt"),
  "/store-preview/guides/figcraft/figcraft-cards-clip.mp4",
  "/store-preview/guides/figcraft/figcraft-cards-widths.webp",
);
credit(
  libraryOfCongress("/store-preview/mods/CREDITS.txt"),
  "/store-preview/mods/figcraft-classic-tools.mp4",
  "/store-preview/mods/figcraft-classic-tools-result.webp",
  "/store-preview/mods/figcraft-simulate-colorblindness.mp4",
  "/store-preview/mods/pdfcraft-find-blanks.mp4",
);
credit(
  works.owl,
  "/store-preview/guides/photocraft/photocraft-owl-bg-remove.mp4",
  "/store-preview/guides/photocraft/photocraft-owl-bg-remove.webp",
);
credit(
  libraryOfCongress("https://www.loc.gov/item/2011634320/"),
  "/store-preview/mods/squoosh-batch-compression.mp4",
);
credit(
  works.fjords,
  "/store-preview/guides/premiere-pro/resolve-arctic.png",
  "/store-preview/guides/after-effects/effectcraft-arctic-clip.mp4",
  "/store-preview/guides/kdenlive/main-kdenlive.webp",
);
credit(
  libraryOfCongress("https://www.loc.gov/item/2011634320/"),
  "/store-preview/guides/photocraft/photocraft-hue-clip.mp4",
  "/store-preview/guides/photocraft/photocraft-black-white-clip.mp4",
);
credit(
  libraryOfCongress("/store-preview/apps/CREDITS.txt"),
  "/store-preview/guides/lightroom/lightcraft-grid-clip.mp4",
  "/store-preview/apps/deckcraft-clip.mp4",
  "/store-preview/apps/deckcraft-clip.webp",
  "/store-preview/apps/pdfcraft-clip.mp4",
  "/store-preview/apps/pdfcraft-clip.webp",
);
credit(
  works.bugNebulaFiles,
  "/store-preview/guides/photocraft/photocraft-color-off.webp",
);
credit(
  [works.bugNebula, works.omegaNebula],
  "/store-preview/mods/photocraft-keep-the-warp.mp4",
  "/store-preview/mods/photocraft-keep-the-warp.webp",
);
credit(works.phosphor, "/store-preview/mods/vectorcraft-compare-gaps.mp4");
credit(
  libraryOfCongress("https://www.loc.gov/item/2018701505/"),
  "/store-preview/apps/opendesign-clip.mp4",
);
credit(
  libraryOfCongress("https://www.loc.gov/item/2011630340/"),
  "/store-preview/guides/photocraft/photocraft-blend-clip.webp",
);
credit(
  libraryOfCongress("https://www.loc.gov/item/2015630916/"),
  "/store-preview/guides/lightroom/lightcraft-temp-clip.mp4",
);
credit(
  libraryOfCongress("https://www.loc.gov/item/2011634720/"),
  "/store-preview/guides/word/wordcraft-report-clip.mp4",
  "/store-preview/guides/word/wordcraft-report-clip.webp",
  "/store-preview/guides/onlyoffice/report-onlyoffice.webp",
  "/store-preview/guides/word/report-onlyoffice.webp",
);
credit(
  works.connectedInteractionKit,
  "/store-preview/guides/designcraft/pdf-before-page.webp",
  "/store-preview/guides/designcraft/designcraft-import-loss.webp",
);
credit(
  works.hackrpi,
  "/store-preview/guides/figcraft/mentor-queue-original.webp",
  "/store-preview/guides/figcraft/mentor-queue-returned.webp",
);
credit(
  libraryOfCongress("https://www.loc.gov/item/2020742760/"),
  "/store-preview/apps/squoosh-clip.mp4",
);
credit(
  libraryOfCongress("/store-preview/apps/immich-photo-credits.txt"),
  "/store-preview/apps/immich.webp",
  "/store-preview/apps/immich-2.webp",
);
credit(
  works.macleod,
  "/store-preview/guides/audacity/main-audacity.webp?v=f310e5045c90",
);
credit(
  works.expandingOurView,
  "/store-preview/guides/powerpoint/edit-deckcraft.webp?v=1f86b9dfa22e",
  "/store-preview/guides/powerpoint/sorter-deckcraft.webp?v=d5dace78210d",
  "/store-preview/guides/pitch/galaxy-pitch.webp",
  "/store-preview/guides/powerpoint/galaxy-powerpoint.webp",
);
credit(works.airlines, "/store-preview/apps/dbeaver.webp?v=0d06dbc19cd9");
credit(
  works.dingleSurfer,
  "/store-preview/guides/shotcut/shotcut-tracking-clip.mp4",
  "/store-preview/guides/shotcut/shotcut-tracking-clip.webp",
);
credit(
  works.goodFortuneCove,
  "/store-preview/guides/shotcut/export-shotcut.webp",
);

for (const picture of Object.values(publisherScreens))
  if (picture && !pictures.has(picture.src))
    credit({ text: picture.maker, href: picture.source }, picture.src);

note(
  "store.modDetail.spedUp",
  "/store-preview/apps/anarlog-clip.mp4",
  "/store-preview/apps/anarlog-clip.webp",
  "/store-preview/mods/squoosh-batch-compression.mp4",
  "/store-preview/mods/squoosh-batch-compression-result.webp",
  "/store-preview/apps/texturecraft-clip.mp4",
  "/store-preview/apps/texturecraft-clip.webp",
  "/store-preview/apps/mailcraft-clip.mp4",
  "/store-preview/apps/mailcraft-clip.webp",
  "/store-preview/guides/outlook-alternatives/mailcraft-inbox-clip.mp4",
  "/store-preview/guides/outlook-alternatives/mailcraft-inbox-clip.webp",
  "/store-preview/guides/audacity/audacity-noise-reduction-clip.mp4",
  "/store-preview/guides/audacity/audacity-noise-reduction-clip.webp",
  "/store-preview/guides/finder/rustyfiles-zip-clip.mp4",
  "/store-preview/guides/finder/rustyfiles-zip-clip.webp",
  "/store-preview/mods/pdfcraft-find-duplicates.mp4",
  "/store-preview/mods/pdfcraft-find-duplicates-result.webp",
  "/store-preview/mods/photocraft-layer-names.mp4",
  "/store-preview/mods/photocraft-layer-names-result.webp",
  "/store-preview/mods/openpencil-copy-all-text.mp4",
  "/store-preview/mods/openpencil-copy-all-text-result.webp",
  "/store-preview/guides/acrobat/organize-pdfcraft-clip.mp4",
  "/store-preview/guides/acrobat/organize-pdfcraft-clip.webp",
  "/store-preview/guides/word/contract-wordcraft-clip.mp4",
  "/store-preview/guides/word/contract-wordcraft-clip.webp",
  "/store-preview/guides/word/paper-wordcraft-clip.mp4",
  "/store-preview/guides/word/paper-wordcraft-clip.webp",
  "/store-preview/guides/wordcraft/report-wordcraft-clip.mp4",
  "/store-preview/guides/wordcraft/report-wordcraft-clip.webp",
  "/store-preview/guides/wordcraft/table-wordcraft-clip.mp4",
  "/store-preview/guides/wordcraft/table-wordcraft-clip.webp",
  "/store-preview/guides/wordcraft/letter-wordcraft-clip.mp4",
  "/store-preview/guides/wordcraft/letter-wordcraft-clip.webp",
  "/store-preview/guides/photocraft/photocraft-brush-clip.mp4",
  "/store-preview/guides/photocraft/photocraft-brush-clip.webp",
  "/store-preview/guides/powerpoint/edit-deckcraft-clip.mp4",
  "/store-preview/guides/powerpoint/edit-deckcraft-clip.webp",
  "/store-preview/guides/powerpoint/transitions-deckcraft-clip.mp4",
  "/store-preview/guides/powerpoint/transitions-deckcraft-clip.webp",
  "/store-preview/guides/after-effects/effectcraft-arctic-clip.mp4",
  "/store-preview/guides/after-effects/effectcraft-arctic-clip.webp",
  "/store-preview/guides/after-effects/effectcraft-graph-clip.mp4",
  "/store-preview/guides/after-effects/effectcraft-graph-clip.webp",
  "/store-preview/guides/effectcraft-review/effectcraft-title-clip.mp4",
  "/store-preview/guides/effectcraft-review/effectcraft-title-clip.webp",
  "/store-preview/guides/cadcraft/plan-cadcraft-clip.mp4",
  "/store-preview/guides/cadcraft/plan-cadcraft-clip.webp",
  "/store-preview/guides/onenote/page-notecraft-clip.mp4",
  "/store-preview/guides/onenote/page-notecraft-clip.webp",
  "/store-preview/guides/audition/soundcraft-long-recording-whole-clip.mp4",
  "/store-preview/guides/audition/soundcraft-long-recording-whole-clip.webp",
  "/store-preview/guides/dbdiagram-io/typing-drawdb-clip.mp4",
  "/store-preview/guides/dbdiagram-io/typing-drawdb-clip.webp",
  "/store-preview/guides/graphviz-review/circle-graphviz-clip.mp4",
  "/store-preview/guides/graphviz-review/circle-graphviz-clip.webp",
  "/store-preview/mods/texturecraft-budget-maps.mp4",
  "/store-preview/mods/texturecraft-budget-maps-result.webp",
  "/store-preview/mods/texturecraft-check-seams.mp4",
  "/store-preview/mods/texturecraft-check-seams-result.webp",
  "/store-preview/mods/photocraft-separate-texture.mp4",
  "/store-preview/mods/photocraft-check-fringes.mp4",
  "/store-preview/apps/pdfcraft-clip.mp4",
  "/store-preview/apps/pdfcraft-clip.webp",
  "/store-preview/guides/word/wordcraft-report-clip.mp4",
  "/store-preview/guides/word/wordcraft-report-clip.webp",
  "/store-preview/apps/super-productivity-clip.mp4",
  "/store-preview/apps/super-productivity-clip.webp",
  "/store-preview/apps/designcraft-clip.mp4",
  "/store-preview/apps/designcraft-clip.webp",
  "/store-preview/mods/pdfcraft-interleave-scans.mp4",
  "/store-preview/mods/pdfcraft-interleave-scans-result.webp",
  "/store-preview/mods/opendesign-check-tap-targets.mp4",
  "/store-preview/mods/opendesign-check-tap-targets-result.webp",
  "/store-preview/mods/openslide-print-handouts.mp4",
  "/store-preview/mods/openslide-print-handouts-result.webp",
  "/store-preview/mods/materialcraft-find-dead-ends.mp4",
  "/store-preview/mods/materialcraft-find-dead-ends-result.webp",
  "/store-preview/mods/pdfcraft-compare-ocr.mp4",
  "/store-preview/mods/pdfcraft-compare-ocr-result.webp",
  "/store-preview/mods/opendesign-comments.mp4",
  "/store-preview/mods/opendesign-comments-result.webp",
  "/store-preview/mods/univer-match-names.mp4",
  "/store-preview/mods/univer-match-names-result.webp",
  "/store-preview/mods/super-productivity-quick-capture.mp4",
  "/store-preview/mods/super-productivity-quick-capture-result.webp",
  "/store-preview/apps/materialcraft-clip.mp4",
  "/store-preview/apps/materialcraft-clip.webp",
  "/store-preview/guides/materialcraft/materialcraft-textured-3d.mp4",
  "/store-preview/guides/materialcraft/materialcraft-textured-3d.webp",
  "/store-preview/mods/super-productivity-freshstart.mp4",
  "/store-preview/mods/super-productivity-freshstart-result.webp",
  "/store-preview/apps/storybook-clip.mp4",
  "/store-preview/apps/storybook-clip.webp",
  "/store-preview/apps/marimo-clip.mp4",
  "/store-preview/apps/marimo-clip.webp",
  "/store-preview/apps/cadcraft-clip.mp4",
  "/store-preview/apps/cadcraft-clip.webp",
  "/store-preview/apps/dbeaver-clip.mp4",
  "/store-preview/apps/dbeaver-clip.webp",
  "/store-preview/mods/zed-compare-syntax.mp4",
  "/store-preview/mods/zed-compare-syntax-result.webp",
  "/store-preview/mods/syncthing-sync-help.mp4",
  "/store-preview/mods/syncthing-sync-help-result.webp",
  "/store-preview/mods/photocraft-smooth-brush.mp4",
  "/store-preview/mods/photocraft-smooth-brush-result.webp",
  "/store-preview/mods/audacity-detect-plosives.mp4",
  "/store-preview/mods/audacity-detect-plosives-result.webp",
  "/store-preview/mods/audacity-tame-sibilance-result.webp",
  "/store-preview/apps/effectcraft-clip.mp4",
  "/store-preview/apps/effectcraft-clip.webp",
  "/store-preview/guides/effectcraft-review/effectcraft-3d-clip.mp4",
  "/store-preview/guides/effectcraft-review/effectcraft-3d-clip.webp",
  "/store-preview/guides/pdfcraft-review/pdfcraft-compare-ocr-before.mp4",
  "/store-preview/guides/pdfcraft-review/pdfcraft-compare-ocr-before.webp",
  "/store-preview/guides/gridcraft/pivot-gridcraft-clip.mp4",
  "/store-preview/guides/gridcraft/pivot-gridcraft-clip.webp",
  "/store-preview/guides/gridcraft/formula-gridcraft-clip.mp4",
  "/store-preview/guides/gridcraft/formula-gridcraft-clip.webp",
  "/store-preview/guides/audition/soundcraft-mixer-clip.mp4",
  "/store-preview/guides/audition/soundcraft-mixer-clip.webp",
  "/store-preview/guides/illustrator/campground-selection-svgedit-clip.mp4",
  "/store-preview/guides/illustrator/campground-selection-svgedit-clip.webp",
  "/store-preview/guides/illustrator/svgedit-ungroup-and-curves-clip.mp4",
  "/store-preview/guides/illustrator/svgedit-ungroup-and-curves-clip.webp",
  "/store-preview/guides/stackedit/stackedit-live-preview-clip.mp4",
  "/store-preview/guides/stackedit/stackedit-live-preview-clip.webp",
  "/store-preview/guides/memos/memos-share-a-list.mp4",
  "/store-preview/guides/memos/memos-share-a-list.webp",
  "/store-preview/guides/opendaw/opendaw-edit-a-melody.mp4",
  "/store-preview/guides/opendaw/opendaw-edit-a-melody.webp",
  "/store-preview/guides/solidcraft-review/solidcraft-revise-a-part.mp4",
  "/store-preview/guides/solidcraft-review/solidcraft-revise-a-part.webp",
  "/store-preview/guides/cadcraft/cadcraft-check-a-hole.mp4",
  "/store-preview/guides/cadcraft/cadcraft-check-a-hole.webp",
  "/store-preview/guides/vikunja/vikunja-timeline-views.mp4",
  "/store-preview/guides/vikunja/vikunja-timeline-views.webp",
  "/store-preview/guides/mermaid-review/mermaid-flowchart-edit.mp4",
  "/store-preview/guides/mermaid-review/mermaid-flowchart-edit.webp",
  "/store-preview/guides/excalidraw/excalidraw-join-without-signing-up.mp4",
  "/store-preview/guides/excalidraw/excalidraw-join-without-signing-up.webp",
  "/store-preview/guides/wordcraft/wordcraft-tracked-changes.mp4",
  "/store-preview/guides/wordcraft/wordcraft-tracked-changes.webp",
  "/store-preview/guides/marktext/marktext-export.mp4",
  "/store-preview/guides/marktext/marktext-export.webp",
  "/store-preview/guides/univer/univer-formulas.mp4",
  "/store-preview/guides/univer/univer-formulas.webp",
  "/store-preview/guides/univer/univer-filter-region.mp4",
  "/store-preview/guides/univer/univer-filter-region.webp",
  "/store-preview/guides/hyperframes-review/hyperframes-without-code.mp4",
  "/store-preview/guides/hyperframes-review/hyperframes-without-code.webp",
  "/store-preview/guides/comfyui/comfyui-reopen-workflow.mp4",
  "/store-preview/guides/comfyui/comfyui-reopen-workflow.webp",
  "/store-preview/guides/code-server/code-server-quick-open.mp4",
  "/store-preview/guides/code-server/code-server-quick-open.webp",
  "/store-preview/guides/mermaid-review/mermaid-sequence.mp4",
  "/store-preview/guides/mermaid-review/mermaid-sequence.webp",
  "/store-preview/guides/memos/memos-organize-by-tag.mp4",
  "/store-preview/guides/memos/memos-organize-by-tag.webp",
  "/store-preview/guides/musescore/musescore-notation-parts.mp4",
  "/store-preview/guides/musescore/musescore-notation-parts.webp",
  "/store-preview/guides/mermaid-review/mermaid-database.mp4",
  "/store-preview/guides/mermaid-review/mermaid-database.webp",
  "/store-preview/guides/memos/memos-find-a-note.mp4",
  "/store-preview/guides/memos/memos-find-a-note.webp",
  "/store-preview/guides/stackedit/stackedit-math-in-stackedit.mp4",
  "/store-preview/guides/stackedit/stackedit-math-in-stackedit.webp",
  "/store-preview/guides/openpencil/openpencil-edit-text.mp4",
  "/store-preview/guides/openpencil/openpencil-edit-text.webp",
  "/store-preview/guides/shotcut/shotcut-vertical-reframe.mp4",
  "/store-preview/guides/shotcut/shotcut-vertical-reframe.webp",
  "/store-preview/guides/excalidraw/excalidraw-typed-flowchart.mp4",
  "/store-preview/guides/excalidraw/excalidraw-typed-flowchart.webp",
  "/store-preview/guides/solidcraft-review/solidcraft-inspect-a-section.mp4",
  "/store-preview/guides/solidcraft-review/solidcraft-inspect-a-section.webp",
  "/store-preview/guides/stackedit/stackedit-mermaid-preview.mp4",
  "/store-preview/guides/stackedit/stackedit-mermaid-preview.webp",
  "/store-preview/guides/dbeaver/dbeaver-er-diagram.mp4",
  "/store-preview/guides/dbeaver/dbeaver-er-diagram.webp",
  "/store-preview/guides/powerpoint/deckcraft-fonts.mp4",
  "/store-preview/guides/powerpoint/deckcraft-fonts.webp",
  "/store-preview/guides/illustrator/svgedit-recolor-icon.mp4",
  "/store-preview/guides/illustrator/svgedit-recolor-icon.webp",
  "/store-preview/guides/mermaid-review/mermaid-picture.mp4",
  "/store-preview/guides/mermaid-review/mermaid-picture.webp",
  "/store-preview/guides/graphviz-review/graphviz-flowchart.mp4",
  "/store-preview/guides/graphviz-review/graphviz-flowchart.webp",
  "/store-preview/guides/powerpoint/deckcraft-presenting.mp4",
  "/store-preview/guides/powerpoint/deckcraft-presenting.webp",
  "/store-preview/guides/powerpoint/deckcraft-copy-and-paste.mp4",
  "/store-preview/guides/powerpoint/deckcraft-copy-and-paste.webp",
  "/store-preview/guides/gridcraft/gridcraft-charts.mp4",
  "/store-preview/guides/gridcraft/gridcraft-charts.webp",
  "/store-preview/guides/stackedit/stackedit-keeping-notes-safe.mp4",
  "/store-preview/guides/stackedit/stackedit-keeping-notes-safe.webp",
  "/store-preview/guides/appflowy/appflowy-views.mp4",
  "/store-preview/guides/appflowy/appflowy-views.webp",
  "/store-preview/guides/gridcraft/gridcraft-compare-and-reshape.mp4",
  "/store-preview/guides/gridcraft/gridcraft-compare-and-reshape.webp",
  "/store-preview/guides/illustrator/svgedit-limits-and-print.mp4",
  "/store-preview/guides/illustrator/svgedit-limits-and-print.webp",
  "/store-preview/guides/vikunja/vikunja-sharing-in-vikunja.mp4",
  "/store-preview/guides/vikunja/vikunja-sharing-in-vikunja.webp",
  "/store-preview/guides/drawdb/drawdb-empty-default.mp4",
  "/store-preview/guides/drawdb/drawdb-empty-default.webp",
  "/store-preview/guides/stackedit/stackedit-sync-in-stackedit.mp4",
  "/store-preview/guides/stackedit/stackedit-sync-in-stackedit.webp",
  "/store-preview/guides/excalidraw/excalidraw-many-drawings.mp4",
  "/store-preview/guides/excalidraw/excalidraw-many-drawings.webp",
  "/store-preview/guides/code-server/code-server-open-files.mp4",
  "/store-preview/guides/code-server/code-server-open-files.webp",
  "/store-preview/guides/opencode/opencode-model-picker.mp4",
  "/store-preview/guides/opencode/opencode-model-picker.webp",
  "/store-preview/guides/zed/zed-changes.mp4",
  "/store-preview/guides/zed/zed-changes.webp",
  "/store-preview/guides/openclaw/openclaw-skills.mp4",
  "/store-preview/guides/openclaw/openclaw-skills.webp",
  "/store-preview/guides/helio/helio-scales.mp4",
  "/store-preview/guides/helio/helio-scales.webp",
  "/store-preview/guides/opendaw/opendaw-saving.mp4",
  "/store-preview/guides/opendaw/opendaw-saving.webp",
  "/store-preview/guides/wordcraft/wordcraft-long-documents.mp4",
  "/store-preview/guides/wordcraft/wordcraft-long-documents.webp",
  "/store-preview/guides/vikunja/vikunja-repeating-in-vikunja.mp4",
  "/store-preview/guides/vikunja/vikunja-repeating-in-vikunja.webp",
  "/store-preview/guides/drawdb/drawdb-type-or-click.mp4",
  "/store-preview/guides/drawdb/drawdb-type-or-click.webp",
  "/store-preview/guides/memos/memos-look-after-memos.mp4",
  "/store-preview/guides/memos/memos-look-after-memos.webp",
  "/store-preview/guides/photocraft/photocraft-cutouts.mp4",
  "/store-preview/guides/photocraft/photocraft-cutouts.webp",
  "/store-preview/guides/squoosh/squoosh-formats-and-limits.mp4",
  "/store-preview/guides/squoosh/squoosh-formats-and-limits.webp",
  "/store-preview/guides/t3/t3-copies.mp4",
  "/store-preview/guides/t3/t3-copies.webp",
  "/store-preview/guides/memos/memos-capture-and-platforms.mp4",
  "/store-preview/guides/memos/memos-capture-and-platforms.webp",
  "/store-preview/guides/drawdb/drawdb-share.mp4",
  "/store-preview/guides/drawdb/drawdb-share.webp",
  "/store-preview/guides/excalidraw/excalidraw-customer-ready.mp4",
  "/store-preview/guides/excalidraw/excalidraw-customer-ready.webp",
  "/store-preview/guides/gridcraft/gridcraft-formulas.mp4",
  "/store-preview/guides/gridcraft/gridcraft-formulas.webp",
  "/store-preview/guides/univer/univer-in-your-own-page.mp4",
  "/store-preview/guides/univer/univer-in-your-own-page.webp",
  "/store-preview/guides/comfyui/comfyui-boxes.mp4",
  "/store-preview/guides/comfyui/comfyui-boxes.webp",
  "/store-preview/guides/gridcraft/gridcraft-macros.mp4",
  "/store-preview/guides/gridcraft/gridcraft-macros.webp",
  "/store-preview/guides/super-productivity/super-productivity-integrations-and-focus.mp4",
  "/store-preview/guides/super-productivity/super-productivity-integrations-and-focus.webp",
  "/store-preview/guides/zen/zen-split-view.mp4",
  "/store-preview/guides/zen/zen-split-view.webp",
  "/store-preview/guides/pdfcraft-review/pdfcraft-edit-text.mp4",
  "/store-preview/guides/pdfcraft-review/pdfcraft-edit-text.webp",
  "/store-preview/guides/gridcraft/gridcraft-pivottables.mp4",
  "/store-preview/guides/gridcraft/gridcraft-pivottables.webp",
  "/store-preview/guides/graphviz-review/graphviz-arrange.mp4",
  "/store-preview/guides/graphviz-review/graphviz-arrange.webp",
  "/store-preview/guides/pdfcraft-review/pdfcraft-redaction.mp4",
  "/store-preview/guides/pdfcraft-review/pdfcraft-redaction.webp",
  "/store-preview/guides/ghostty/ghostty-one-result.webp",
  "/store-preview/guides/pdfcraft-review/pdfcraft-forms.mp4",
  "/store-preview/guides/pdfcraft-review/pdfcraft-forms.webp",
  "/store-preview/guides/notecraft/notecraft-ocr-search-results.webp",
  "/store-preview/guides/onlyoffice/onlyoffice-writing-together.webp",
  "/store-preview/guides/google-chrome/brave-import-chrome.webp",
  "/store-preview/guides/vectorcraft/vectorcraft-cyan-detail.webp",
  "/store-preview/guides/audacity/audacity-voice-music-envelope.webp",
  "/store-preview/guides/t3-review/t3-several-models.webp",
  "/store-preview/guides/openclaw/openclaw-model-picker.webp",
  "/store-preview/guides/comfyui/comfyui-batch-resize-after.webp",
  "/store-preview/guides/comfyui/comfyui-batch-resize-before.webp",
  "/store-preview/guides/vectorcraft/vectorcraft-print-and-type.mp4",
  "/store-preview/guides/vectorcraft/vectorcraft-print-and-type.webp",
  "/store-preview/guides/dropbox/syncthing-sync-conflict.webp",
  "/store-preview/guides/designcraft/designcraft-data-merge.mp4",
  "/store-preview/guides/designcraft/designcraft-data-merge.webp",
  "/store-preview/guides/open-webui/open-webui-extra-setup.mp4",
  "/store-preview/guides/open-webui/open-webui-extra-setup.webp",
  "/store-preview/guides/designcraft/designcraft-print-pdf.mp4",
  "/store-preview/guides/designcraft/designcraft-print-pdf.webp",
  "/store-preview/guides/immich/immich-share-an-album.mp4",
  "/store-preview/guides/immich/immich-share-an-album.webp",
  "/store-preview/guides/mail/mail-keyboard-triage.mp4",
  "/store-preview/guides/mail/mail-keyboard-triage.webp",
  "/store-preview/guides/posthog/posthog-signup-funnel.mp4",
  "/store-preview/guides/posthog/posthog-signup-funnel.webp",
  "/store-preview/guides/compositor/compositor-daily-editing.mp4",
  "/store-preview/guides/compositor/compositor-daily-editing.webp",
  "/store-preview/guides/cadcraft/cadcraft-draft-a-panel.mp4",
  "/store-preview/guides/cadcraft/cadcraft-draft-a-panel.webp",
  "/store-preview/guides/notecraft/notecraft-search-five-pages.mp4",
  "/store-preview/guides/notecraft/notecraft-search-five-pages.webp",
  "/store-preview/guides/univer/univer-what-costs-extra.mp4",
  "/store-preview/guides/univer/univer-what-costs-extra.webp",
  "/store-preview/mods/squoosh-presets.mp4",
  "/store-preview/mods/squoosh-presets-result.webp",
  "/store-preview/guides/graphviz-review/picture-graphviz-clip.mp4",
  "/store-preview/guides/graphviz-review/picture-graphviz-clip.webp",
  "/store-preview/guides/graphviz-review/network-graphviz-clip.mp4",
  "/store-preview/guides/graphviz-review/network-graphviz-clip.webp",
  "/store-preview/mods/figcraft-check-tap-zones.mp4",
  "/store-preview/mods/figcraft-check-tap-zones-result.webp",
  "/store-preview/mods/wordcraft-find-repeats.mp4",
  "/store-preview/mods/wordcraft-find-repeats-result.webp",
  "/store-preview/mods/openpencil-remap-fonts.mp4",
  "/store-preview/mods/openpencil-remap-fonts-result.webp",
  "/store-preview/apps/chrome-devtools-clip.mp4",
  "/store-preview/apps/chrome-devtools-clip.webp",
  "/store-preview/guides/clips/clips-timed-comment-clip.mp4",
  "/store-preview/guides/clips/clips-timed-comment-clip.webp",
  "/store-preview/guides/shotcut/shotcut-tracking-clip.mp4",
  "/store-preview/guides/shotcut/shotcut-tracking-clip.webp",
  "/store-preview/guides/shotcut/shotcut-vertical-clip.mp4",
  "/store-preview/guides/shotcut/shotcut-vertical-clip.webp",
);
note(
  "store.openCodeFiles",
  "/store-preview/apps/opencode-clip.mp4",
  "/store-preview/apps/opencode-clip.webp",
);
note(
  "store.t3Tests",
  "/store-preview/apps/t3-clip.mp4",
  "/store-preview/apps/t3-clip.webp",
);
note(
  "store.exampleAnswer",
  "/store-preview/mods/vscode-agent-workbench.mp4",
  "/store-preview/mods/code-server-route-comments.mp4",
  "/store-preview/mods/code-server-route-comments-result.webp",
);

/** Pictures with see-through parts, which need white behind them. */
const lightBackgrounds = new Set([
  "/store-preview/guides/apple-notes/notes-checklist-photo.webp",
  "/store-preview/guides/apple-notes/notes-tags-photo.webp",
]);

const withoutVersion = (src: string) => src.replace(/\?.*$/, "");

/** A credit filed for one `?v=` version wins over the one for the file. */
export const pictureCredit = (src: string) =>
  pictures.get(src) ?? pictures.get(withoutVersion(src));

export const lightBackground = (src: string) =>
  lightBackgrounds.has(withoutVersion(src));

/** Whether a clip shows its credit in a window too: a license or a note asks for it. */
credit(
  {
    text: "Super Productivity (MIT), github.com/super-productivity/super-productivity",
    href: "https://github.com/super-productivity/super-productivity",
  },
  "/store-preview/guides/super-productivity/super-productivity-phone.webp",
);

export function needsCredit(src: string) {
  const filed = pictureCredit(src);
  return Boolean(filed?.note ?? filed?.credits.some(({ license }) => license));
}

/** A slide's own credits, then the filed ones it doesn't repeat. */
export function slideCredits({
  src,
  clip,
  credit = [],
  credits = [],
}: {
  src: string;
  clip?: { src: string } | undefined;
  credit?: Credit | Credit[] | undefined;
  credits?: Inline[] | undefined;
}) {
  const own = [credit].flat();
  // A clip's credit is filed under its MP4 without the `?v=` version.
  const filed = pictureCredit(clip ? withoutVersion(clip.src) : src);
  const linked = [
    ...own,
    ...credits.filter((part) => typeof part !== "string"),
  ].map(({ href }) => href);
  return {
    credits: [
      ...own,
      ...(filed?.credits ?? []).filter(({ href }) => !linked.includes(href)),
    ],
    note: filed?.note,
  };
}

credit(
  {
    text: "Ridgeline · FigCraft contributors and StockSnap photographers",
    href: "/store-preview/guides/figcraft/CREDITS.md",
  },
  "/store-preview/guides/figcraft/figcraft-design-lead.mp4",
  "/store-preview/guides/figcraft/figcraft-design-lead.webp",
  "/store-preview/guides/figma/figcraft-auto-layout-clip.mp4",
  "/store-preview/guides/figma/figcraft-auto-layout-clip.webp",
  "/store-preview/guides/figcraft/figcraft-component-colour.mp4",
  "/store-preview/guides/figcraft/figcraft-component-colour.webp",
  "/store-preview/guides/figcraft/figcraft-corner-radius.mp4",
  "/store-preview/guides/figcraft/figcraft-corner-radius.webp",
  "/store-preview/guides/figcraft/figcraft-prototype-play.mp4",
  "/store-preview/guides/figcraft/figcraft-prototype-play.webp",
  "/store-preview/guides/figma/mountain-weather-figcraft-clip.mp4",
  "/store-preview/guides/figma/mountain-weather-figcraft-clip.webp",
);
credit(
  {
    text: "Life buoy beach sand · Rawpixel",
    href: "https://www.rawpixel.com/image/6031417/photo-image-public-domain-nature-beach",
    license: {
      name: "CC0",
      href: "https://creativecommons.org/publicdomain/zero/1.0/",
    },
  },
  "/store-preview/guides/photocraft/photocraft-removing-objects.mp4",
  "/store-preview/guides/photocraft/photocraft-removing-objects.webp",
);
credit(
  libraryOfCongress("https://www.loc.gov/item/2011630340/"),
  "/store-preview/guides/photocraft/photocraft-paint-strokes.mp4",
  "/store-preview/guides/photocraft/photocraft-paint-strokes.webp",
);
credit(
  {
    text: "Cosmic Cliffs · NASA, ESA, CSA, STScI",
    href: "https://science.nasa.gov/asset/webb/cosmic-cliffs-in-the-carina-nebula-nircam-image/",
  },
  "/store-preview/guides/google-chrome/brave-shields.webp",
  "/store-preview/guides/google-chrome/brave-shields.webp?v=c12fa66997",
);
credit(
  {
    text: "Kyoto · Wikivoyage contributors",
    href: "https://en.wikivoyage.org/wiki/Kyoto",
    license: {
      name: "CC BY-SA 4.0",
      href: "https://creativecommons.org/licenses/by-sa/4.0/",
    },
  },
  "/store-preview/guides/google-chrome/firefox-tab-groups.webp",
);
credit(
  {
    text: "The Gift of the Magi · O. Henry",
    href: "https://en.wikisource.org/wiki/The_Four_Million/The_Gift_of_the_Magi",
  },
  "/store-preview/guides/google-chrome/firefox-reader-view.webp",
);
credit(
  {
    text: "Spring · Blender Foundation, over a Wikibooks recipe",
    href: "https://studio.blender.org/films/spring/",
    license: {
      name: "CC BY 4.0",
      href: "https://creativecommons.org/licenses/by/4.0/",
    },
  },
  "/store-preview/guides/google-chrome/firefox-picture-in-picture.webp",
);
credit(
  [works.halfDome, works.yosemitePark],
  "/store-preview/guides/arc/zen-glance.webp",
);
credit(works.yosemitePark, "/store-preview/guides/arc/zen-spaces.webp");

credit(
  [
    {
      text: "Heceta Head Lighthouse · Carol M. Highsmith Archive, Library of Congress",
      href: "https://www.loc.gov/item/2011630340/",
    },
    {
      text: "Flowers at the Desert Botanical Garden · Carol M. Highsmith Archive, Library of Congress",
      href: "https://www.loc.gov/item/2011634320/",
    },
    {
      text: "Point Montara Lighthouse · Carol M. Highsmith Archive, Library of Congress",
      href: "https://www.loc.gov/item/2011630359/",
    },
    {
      text: "Saguaro sunset · Carol M. Highsmith Archive, Library of Congress",
      href: "https://www.loc.gov/item/2018703807/",
    },
  ],
  "/store-preview/apps/figcraft-clip.mp4",
  "/store-preview/apps/figcraft-clip.webp",
);

credit(
  {
    text: "NASA Johnson Space Center",
    href: "https://commons.wikimedia.org/wiki/File:NASA_Astronaut_Don_Pettit_Talks_with_KOIN-TV,_Portland,_Oregon_-_April_16,_2025_(iss072m261061434).webm",
  },
  "/store-preview/guides/filmcraft/shift-captions.webp",
);

credit(
  {
    text: "RSCode · Artur Rok (Apache-2.0)",
    href: "https://github.com/rokartur/rscode",
  },
  "/store-preview/apps/rscode.webp",
  "/store-preview/apps/rscode-2.webp",
);

credit({
  text: "ChatGPT desktop app showing Codex in the sidebar · OpenAI",
  href: "https://openai.com/codex/",
});

/** Every credit line, for looking up the ones written in English words. */
export const creditTexts = () =>
  [...pictures.values()].flatMap(({ credits }) =>
    credits.map(({ text }) => text),
  );
