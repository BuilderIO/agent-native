// i18n-raw-literal-disable-file: Picture credits for English guides.
import { publisherScreens } from "../store-interface-sources";

type Source = {
  maker: string;
  href?: string;
  prefix: string;
  suffix?: string;
};
type Credit = Source & {
  suffixKey?: "store.resizedPreview";
  lightBackground?: boolean;
  /** Further sources, shown after the first. */
  more?: Source[];
};

// The same file can appear in an opening window, a gallery and a comparison.
const credits = new Map<string, Credit>();
function illustration(maker: string, href: string, ...pictures: string[]) {
  for (const picture of pictures)
    credits.set(picture, { prefix: "Illustration: ", maker, href });
}
export const picturePrefix = "Picture: ";
function credit(maker: string, href: string, ...pictures: string[]) {
  for (const picture of pictures)
    credits.set(picture, { prefix: picturePrefix, maker, href });
}

credit(
  "Ableton",
  "https://www.ableton.com/en/press/",
  "/store-preview/guides/ableton-live/ableton-live-main.webp",
);
credit(
  "Adobe",
  "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/home",
  "/store-preview/guides/substance-3d-designer/stone-designer.webp",
);
credit(
  "Adobe",
  "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/home",
  "/store-preview/guides/substance-3d-painter/paint-machine-painter.webp",
);
credit(
  "Adobe",
  "https://www.adobe.com/products/photoshop-lightroom.html",
  "/store-preview/guides/lightroom/anywhere-lightroom.webp",
  "/store-preview/guides/lightroom/culling-lightroom.webp",
);
credit(
  "Amplitude",
  "https://amplitude.com/session-replay",
  "/store-preview/guides/posthog/replay-amplitude.webp",
);
credit(
  "Amplitude",
  "https://amplitude.com/web-analytics",
  "/store-preview/guides/posthog/funnel-amplitude.webp",
);
credit(
  "Anthropic",
  "https://claude.com/resources/articles/preview-review-and-merge-with-claude-code",
  "/store-preview/guides/opencode-review/claude-code-review.webp",
);
credit(
  "Anthropic",
  "https://code.claude.com/docs/en/agent-view",
  "/store-preview/guides/claude-code/claude-code-sessions.webp",
);
credit(
  "Anthropic",
  "https://code.claude.com/docs/en/vs-code",
  "/store-preview/guides/claude-code/claude-code-editor.webp",
);
credit(
  "ArmorPaint (ArmorTools)",
  "https://armorpaint.org/",
  "/store-preview/guides/substance-3d-painter/dragon-ship-armorpaint.webp",
  "/store-preview/guides/substance-3d-painter/pilot-suit-armorpaint.webp",
);
credit(
  "Autodesk",
  "https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-MAC-WhatsNew/files/GUID-81FF4C76-6077-4D2B-9081-250BDBEA645D.htm",
  "/store-preview/guides/autocad/office-plan-autocad.webp",
);
credit(
  "Avid",
  "https://resources.avid.com/SupportFiles/Sibelius/2025.10/Whats_New_in_Sibelius.pdf",
  "/store-preview/guides/sibelius-alternatives/sibelius-ultimate-main.webp",
);
credit(
  "CapCut",
  "https://www.capcut.com/",
  "/store-preview/guides/capcut/captions-capcut-by-capcut.webp",
);
credit(
  "Conductor",
  "https://www.conductor.build/",
  "/store-preview/guides/conductor/conductor-workspace.webp",
);
credit(
  "Conductor",
  "https://www.conductor.build/changelog",
  "/store-preview/guides/conductor/conductor-artifact.webp",
);
credit(
  "Cursor (Anysphere)",
  "https://cursor.com/blog/cursor-3",
  "/store-preview/guides/cursor/c-cur-changes.webp",
  "/store-preview/guides/zed-review/cursor-agents.webp",
);
credit(
  "Cursor (Anysphere)",
  "https://cursor.com/changelog/2-3",
  "/store-preview/guides/cursor/c-cur-editor.webp",
);
credit(
  "Cursor (Anysphere)",
  "https://cursor.com/changelog/3-0",
  "/store-preview/guides/cursor/c-cur-main.webp",
);
credit(
  "Dassault Systèmes",
  "https://blogs.solidworks.com/products/solidworks/whats-new-in-solidworks-2026-design",
  "/store-preview/guides/solidworks/control-panel-solidworks.webp",
  "/store-preview/guides/solidworks/wiring-solidworks.webp",
);
credit(
  "Dropbox",
  "https://learn.dropbox.com/video-library/add-dropbox-to-file-explorer",
  "/store-preview/guides/dropbox/dropbox-files.webp",
);
credit(
  "Dropbox",
  "https://learn.dropbox.com/video-library/make-dropbox-files-available-offline",
  "/store-preview/guides/dropbox/dropbox-online-only.webp",
);
illustration(
  "Dropbox",
  "https://www.dropbox.com/desktop",
  "/store-preview/guides/dropbox/dropbox-menu.webp",
);
illustration(
  "Dropbox",
  "https://www.dropbox.com/features/sync",
  "/store-preview/guides/dropbox/dropbox-restore.webp",
);
illustration(
  "Google",
  "https://workspace.google.com/products/docs/",
  "/store-preview/guides/google-docs/assign-comment-google-docs.webp",
  "/store-preview/guides/google-docs/editor-google-docs.webp",
  "/store-preview/guides/google-docs/sharing-google-docs.webp",
  "/store-preview/guides/google-docs/version-history-google-docs.webp",
  "/store-preview/guides/google-docs/working-together-google-docs.webp",
);
illustration(
  "Google",
  "https://workspace.google.com/products/gmail/",
  "/store-preview/guides/gmail-alternatives/gmail-compose-by-google.webp",
);
illustration(
  "Google",
  "https://workspace.google.com/resources/appointment-scheduling/",
  "/store-preview/guides/google-calendar-alternatives/google-calendar-booking-schedule-by-google.webp",
  "/store-preview/guides/google-calendar-alternatives/google-calendar-booking-setup-by-google.webp",
  "/store-preview/guides/google-calendar-alternatives/google-calendar-conflict-check-by-google.webp",
);
credit(
  "Google",
  "https://www.google.com/photos/about/",
  "/store-preview/guides/google-photos/documents-google-photos.webp",
  "/store-preview/guides/google-photos/home-google-photos.webp",
  "/store-preview/guides/google-photos/phone-google-photos.webp",
);
credit(
  "Immich",
  "https://immich.app/",
  "/store-preview/guides/immich/faces-immich.webp",
  "/store-preview/guides/immich/phone-backup-immich.webp",
);
credit(
  "Manus",
  "https://manus.im/blog/introducing-manus-flex",
  "/store-preview/guides/manus/manus-models.webp",
);
credit(
  "Manus",
  "https://manus.im/docs/automations",
  "/store-preview/guides/manus/manus-schedule.webp",
);
credit(
  "Manus",
  "https://manus.im/docs/features/skills",
  "/store-preview/guides/manus/manus-skills.webp",
);
credit(
  "Manus",
  "https://manus.im/docs/features/video-editor",
  "/store-preview/guides/manus/manus-result.webp",
);
credit(
  "Microsoft",
  "https://www.microsoft.com/en-us/microsoft-365/onenote/",
  "/store-preview/guides/onenote/official-onenote.webp",
  "/store-preview/interfaces/notesui-onenote.webp",
);
credit(
  "Microsoft",
  "https://www.microsoft.com/en-us/microsoft-365/outlook/",
  "/store-preview/interfaces/notesui-outlook.webp",
);
credit(
  "Microsoft",
  "https://apps.apple.com/us/app/microsoft-word/id462054704?mt=12",
  "/store-preview/guides/onlyoffice/comments-microsoft-word.webp",
  "/store-preview/guides/word/comments-microsoft-word.webp",
  "/store-preview/guides/word/editor-microsoft-word.webp",
  "/store-preview/guides/word/table-microsoft-word.webp",
);
credit(
  "Notion Labs",
  "https://notion.notion.site/Media-Kit-205535b1d9c4440497a3d7a2ac096286",
  "/store-preview/guides/notion/official-notion.webp",
);
credit(
  "Open Slide",
  "https://github.com/open-slide/open-slide#readme",
  "/store-preview/guides/openslide-review/agent-openslide.webp",
);
credit(
  "OpenAI",
  "https://apps.apple.com/us/app/chatgpt/id6448311069",
  "/store-preview/guides/chatgpt/chatgpt-images.webp",
  "/store-preview/guides/chatgpt/chatgpt-photo.webp",
);
credit(
  "OpenClaw",
  "https://openclaw.ai/",
  "/store-preview/guides/manus/openclaw-chat.webp",
  "/store-preview/guides/manus/openclaw-trip.webp",
);
credit(
  "OpenCode (Anomaly)",
  "https://github.com/anomalyco/opencode/tree/dev/services/site/public/brand/screenshots",
  "/store-preview/guides/claude-code/opencode-desktop.webp",
  "/store-preview/guides/claude-code/opencode-session.webp",
  "/store-preview/guides/opencode-review/opencode-changes.webp",
);
credit(
  "OpenCode (Anomaly)",
  "https://opencode.ai/desktop",
  "/store-preview/guides/opencode-review/opencode-agents.webp",
);
credit(
  "T3 Tools",
  "https://t3.codes/",
  "/store-preview/guides/conductor/t3-tablet.webp",
  "/store-preview/guides/conductor/t3-thread.webp",
);
credit(
  "The Browser Company",
  "https://arc.net/",
  "/store-preview/guides/arc/arc-library.webp",
);
for (const picture of [
  "/store-preview/guides/graphviz-review/inspector-omnigraffle.webp",
  "/store-preview/guides/graphviz-review/process-omnigraffle.webp",
  "/store-preview/guides/omnigraffle-alternatives/inspector-omnigraffle.webp",
  "/store-preview/guides/omnigraffle-alternatives/process-omnigraffle.webp",
  "/store-preview/guides/omnigraffle-alternatives/wireframe-omnigraffle.webp",
]) {
  credits.set(picture, {
    prefix: "Image courtesy of ",
    maker: "the Omni Group",
    href: "https://www.omnigroup.com/omnigraffle",
    suffix: ".",
  });
}
credits.set("/store-preview/mods/vscode-canvas.webp", {
  prefix: "Photos: Point Montara, Heceta Head and Point Arena lighthouses. ",
  maker:
    "Carol M. Highsmith Archive, Library of Congress, Prints and Photographs Division",
  href: "https://www.loc.gov/item/2011630340/",
  suffix: ". Cropped, darkened and lettered.",
});
// Translated guides use Store pictures in the heading and beside each app.
credit(
  "CADCraft contributors",
  "https://github.com/storytold/cadcraft",
  "/store-preview/apps/cadcraft.webp",
  "/store-preview/apps/cadcraft-2.webp",
);
credit(
  "DeckCraft contributors",
  "https://github.com/storytold/deckcraft",
  "/store-preview/apps/deckcraft.webp",
);
credit(
  "DesignCraft contributors",
  "https://github.com/storytold/designcraft",
  "/store-preview/apps/designcraft.webp",
);
credit(
  "FilmCraft contributors",
  "https://github.com/storytold/filmcraft",
  "/store-preview/apps/filmcraft.webp",
  "/store-preview/apps/filmcraft-2.webp",
);
credit(
  "Ghostty",
  "https://ghostty.org/",
  "/store-preview/apps/ghostty.webp",
  "/store-preview/apps/ghostty-2.webp",
);
for (const file of [
  "/store-preview/guides/warp/ghostty-config-lookup.webp",
  "/store-preview/guides/warp/ghostty-quick-terminal.webp",
]) {
  credits.set(file, {
    prefix: picturePrefix,
    maker: "Ghostty 1.4.0",
    href: "https://github.com/ghostty-org/ghostty",
    suffix: " (MIT). Made-up config and project files.",
  });
}
for (const file of [
  "/store-preview/guides/audacity/audacity-noise-reduction.webp",
  "/store-preview/guides/audacity/audacity-spectrogram.webp",
]) {
  credits.set(file, {
    prefix: picturePrefix,
    maker: "Audacity 4.0.2",
    href: "https://github.com/audacity/audacity",
    suffix: " (GPL-3.0-or-later). Synthetic test audio.",
  });
}
credits.set("/store-preview/guides/arc/zen-space-route.webp", {
  prefix: picturePrefix,
  maker: "Zen 1.28b",
  href: "https://github.com/zen-browser/desktop",
  suffix: " (MPL-2.0). Made-up local route and space.",
});
credit(
  "LightCraft contributors",
  "https://github.com/storytold/lightcraft",
  "/store-preview/apps/lightcraft-nofilmstrip.webp",
  "/store-preview/apps/lightcraft-3-nofilmstrip.webp",
);
credit(
  "MaterialCraft contributors",
  "https://github.com/storytold/materialcraft",
  "/store-preview/apps/materialcraft.webp",
  "/store-preview/apps/materialcraft-2.webp",
);
credit(
  "NoteCraft contributors",
  "https://github.com/AlienTechSoftware/notecraft",
  "/store-preview/apps/notecraft.webp",
  "/store-preview/apps/notecraft-2.webp",
);
credit(
  "PdfCraft contributors",
  "https://github.com/storytold/pdfcraft",
  "/store-preview/apps/pdfcraft.webp",
  "/store-preview/apps/pdfcraft-2.webp",
);
credit(
  "PhotoCraft contributors",
  "https://github.com/storytold/photocraft",
  "/store-preview/apps/photocraft.webp",
  "/store-preview/apps/photocraft-2.webp",
);
credit(
  "SoundCraft contributors",
  "https://github.com/storytold/soundcraft",
  "/store-preview/apps/soundcraft.webp",
  "/store-preview/apps/soundcraft-2.webp",
);
credit(
  "TextureCraft contributors",
  "https://github.com/storytold/texturecraft",
  "/store-preview/apps/texturecraft.webp",
  "/store-preview/apps/texturecraft-2.webp",
);
credit(
  "WordCraft contributors",
  "https://github.com/storytold/wordcraft",
  "/store-preview/apps/wordcraft.webp",
  "/store-preview/apps/wordcraft-2.webp",
);
credit(
  "Zed Industries",
  "https://github.com/zed-industries/zed",
  "/store-preview/apps/zed.webp",
);
credit(
  "VectorCraft contributors",
  "https://github.com/storytold/vectorcraft/blob/v0.25.3/docs/images/shot-2-ribbons.png",
  "/store-preview/apps/vectorcraft-2.webp",
);
credits.set("/store-preview/apps/vectorcraft.webp", {
  prefix: "Screenshot and Neon Drive artwork by the ",
  maker: "VectorCraft contributors",
  href: "https://github.com/storytold/vectorcraft",
  suffix: " (MIT)",
});
credit(
  "Zed Industries",
  "https://zed.dev/blog/parallel-agents",
  "/store-preview/guides/cursor/c-zed-agent.webp",
  "/store-preview/guides/zed-review/zed-agents.webp",
);
credit(
  "Zed Industries",
  "https://zed.dev/",
  "/store-preview/guides/cursor/d-zed-main.webp",
  "/store-preview/guides/cursor/d-zed-git.webp",
  "/store-preview/guides/cursor/d-zed-conflict.webp",
);

credit(
  "CapCut",
  "https://www.capcut.com/",
  "/store-preview/guides/capcut/editor-capcut-by-capcut.webp",
);
credit(
  "OpenCode (Anomaly)",
  "https://opencode.ai/",
  "/store-preview/guides/opencode-review/opencode-model.webp",
);

credits.set("/store-preview/guides/pixelmator/butterfly-pixelmator.webp", {
  prefix: "Photo: ",
  maker: "Wilfredo Rodríguez (CC0)",
  href: "https://commons.wikimedia.org/wiki/File:Chlosyne_lacinia.jpg",
});

credit(
  "Typora",
  "https://typora.io/",
  "/store-preview/guides/typora/official-typora.webp",
  "/store-preview/interfaces/notesui-typora.webp",
);
credit(
  "MarkText",
  "https://github.com/marktext/marktext",
  "/store-preview/guides/typora/table-marktext.webp",
);
credit(
  "T3 Tools",
  "https://github.com/pingdotgg/t3code",
  "/store-preview/guides/conductor/t3-phone.webp",
  "/store-preview/guides/t3-review/t3-commit.webp",
);
credit(
  "MailCraft contributors",
  "https://github.com/UCSLabs/mailcraft",
  "/store-preview/apps/mailcraft.webp",
  "/store-preview/apps/mailcraft-2.webp",
  "/store-preview/guides/outlook-alternatives/mailcraft-inbox.webp",
  "/store-preview/guides/outlook-alternatives/mailcraft-import-pst.webp",
  "/store-preview/guides/outlook-alternatives/mailcraft-calendar-week.webp",
);
credit(
  "ArtCraft",
  "https://github.com/storytold/texturecraft/tree/v0.7.4/docs/images",
  "/store-preview/guides/texturecraft-review/workspace-texturecraft.webp",
);
for (const view of ["", "-2"])
  credits.set(`/store-preview/apps/comfyui-butterfly${view}.webp`, {
    prefix: "Photo: ",
    maker: "Wilfredo Rodríguez (CC0)",
    href: "https://commons.wikimedia.org/wiki/File:Chlosyne_lacinia.jpg",
    suffix: ". Preview resized and cropped.",
    suffixKey: "store.resizedPreview",
  });

credit(
  "Pitch",
  "https://pitch.com/",
  "/store-preview/interfaces/notesui-pitch.webp",
);
credit(
  "Microsoft",
  "https://code.visualstudio.com/",
  "/store-preview/interfaces/devui-vs-code.png",
);

for (const picture of Object.values(publisherScreens)) {
  if (picture && !credits.has(picture.src)) {
    credit(picture.maker, picture.source, picture.src);
  }
}

for (const file of ["notes-checklist-photo.webp", "notes-tags-photo.webp"]) {
  credits.set("/store-preview/guides/apple-notes/" + file, {
    prefix: "Photo: ",
    maker: "Carol M. Highsmith Archive, Library of Congress",
    href: "https://www.loc.gov/item/2013632217/",
    lightBackground: true,
  });
}

credits.set("/store-preview/guides/designcraft/coastal-light.png", {
  prefix: "Photo: ",
  maker: "Carol M. Highsmith Archive, Library of Congress",
  href: "https://www.loc.gov/item/2011630359/",
  suffix: ". Cropped.",
});

const heceta = {
  maker: "Heceta Head Lighthouse",
  href: "https://www.loc.gov/item/2011630340/",
};
const montara = {
  maker: "Point Montara Lighthouse",
  href: "https://www.loc.gov/item/2011630359/",
};
const arena = {
  maker: "Point Arena Lighthouse",
  href: "https://www.loc.gov/item/2013632217/",
};
const flowers = {
  maker: "flowers at the Desert Botanical Garden",
  href: "https://www.loc.gov/item/2011634320/",
};
const sunset = {
  maker: "desert sunset in Yuma County",
  href: "https://www.loc.gov/item/2018701505/",
};
const matterhorn = {
  maker: "Matterhorn",
  href: "https://unsplash.com/photos/majestic-snow-capped-matterhorn-peak-under-a-clear-blue-sky-3GQEHUHzghw",
};
const highsmith =
  ", Carol M. Highsmith Archive, Library of Congress, Prints and Photographs Division";
// Samples shown in Store clips, filed under each clip's MP4.
credits.set("/store-preview/mods/openpencil-simulate-colorblindness.mp4", {
  prefix: "Poster drawn by us. Lettering: ",
  maker: "Inter",
  href: "https://github.com/rsms/inter",
  suffix: ", SIL Open Font License 1.1.",
});
credits.set("/store-preview/mods/figcraft-simulate-colorblindness.mp4", {
  prefix: "Photos: ",
  maker: "saguaro at sunset",
  href: "https://www.loc.gov/item/2018703803/",
  suffix: "",
  more: [
    { prefix: ", ", ...heceta },
    { prefix: ", ", ...flowers },
    {
      prefix: " and ",
      maker: "Houston at night",
      href: "https://www.loc.gov/item/2011630476/",
      suffix: highsmith + ". All cropped.",
    },
  ],
});
credits.set("/store-preview/mods/figcraft-stress-test-text.mp4", {
  prefix: "Coffee Pot, Louis Rorimer and Rokesley Shop, about 1910. ",
  maker: "Cleveland Museum of Art",
  href: "https://clevelandart.org/art/1991.314.1",
  suffix: ", CC0 (1991.314.1).",
});
credits.set("/store-preview/mods/photocraft-separate-texture.mp4", {
  prefix: "Recorded in ",
  maker: "PhotoCraft 0.24.6",
  href: "https://github.com/storytold/photocraft",
  suffix:
    " (MIT or Apache-2.0, web edition) with the Separate texture mod, on a generated picture. We captured it frame by frame, sped it up and added the pointer.",
});
credits.set("/store-preview/mods/excalidraw-select-branch.mp4", {
  prefix: "Photo: Heceta Head Lighthouse, Yachats, Oregon. ",
  maker: "Carol M. Highsmith Archive, Library of Congress",
  href: "https://www.loc.gov/item/2011630340/",
  suffix: ", Prints and Photographs Division. Cropped.",
});
credits.set("/store-preview/mods/excalidraw-code-window.mp4", {
  prefix: "Photo: Heceta Head Lighthouse, Yachats, Oregon. ",
  maker: "Carol M. Highsmith Archive, Library of Congress",
  href: "https://www.loc.gov/item/2011630340/",
  suffix: ", Prints and Photographs Division. Cropped.",
});
credits.set("/store-preview/mods/openpencil-preview-breakpoints.mp4", {
  prefix: "Shop and prices made up. Product photos: ",
  maker: "Cleveland Museum of Art",
  href: "https://clevelandart.org/art/2018.261",
  suffix: ", CC0 (2018.261, 1982.5, 1955.40.1, 2022.168).",
});
credits.set("/store-preview/mods/squoosh-presets.mp4", {
  prefix:
    "Recorded in Squoosh (Apache-2.0) web edition running the Compression recipes mod on the Heceta Head Lighthouse photo (",
  maker: "Carol M. Highsmith Archive, Library of Congress",
  href: "https://www.loc.gov/item/2011630340/",
  suffix: "). We captured it frame by frame, sped it up and added the pointer.",
});
for (const clip of [
  "excalidraw-tidy-diagram-coast",
  "excalidraw-highlight-words",
  "excalidraw-paste-table",
]) {
  credits.set(`/store-preview/mods/${clip}.mp4`, {
    prefix: "Photo: Heceta Head Lighthouse, Yachats, Oregon. ",
    maker: "Carol M. Highsmith Archive, Library of Congress",
    href: "https://www.loc.gov/item/2011630340/",
    suffix: ", Prints and Photographs Division. Cropped.",
  });
}
for (const file of [
  "excalidraw-dark.mp4",
  "excalidraw-dark.webp",
  "excalidraw-dark-result.webp",
]) {
  credits.set(`/store-preview/mods/${file}`, {
    prefix: "Photo: Point Montara Lighthouse, Montara, California. ",
    maker: "Carol M. Highsmith Archive, Library of Congress",
    href: "https://www.loc.gov/item/2011630359/",
    suffix: ", Prints and Photographs Division.",
  });
}
// This mod page shows a still, not a clip.
credits.set("/store-preview/mods/excalidraw-slides.webp", {
  prefix: "Photo: ",
  maker: "Carol M. Highsmith Archive, Library of Congress",
  href: "https://www.loc.gov/item/2011630359/",
});
for (const file of [
  "/store-preview/mods/squoosh-limit-size.mp4",
  "/store-preview/mods/squoosh-limit-size-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Squoosh",
    href: "https://github.com/GoogleChromeLabs/squoosh",
    suffix:
      " (Apache-2.0) with our Limit size mod. The Edit panel also shows the Crop control. Photo: ",
    more: [
      {
        prefix: "",
        maker: "Pablo Garcia Saldaña, Wikimedia Commons",
        href: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg",
        suffix: ", CC0. We trimmed static pauses and added the pointer.",
      },
    ],
  });
}
for (const file of [
  "/store-preview/mods/vectorcraft-flag-fractional-edges.mp4",
  "/store-preview/mods/vectorcraft-flag-fractional-edges-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "VectorCraft 0.25.3",
    href: "https://github.com/storytold/vectorcraft",
    suffix:
      " (MIT or Apache-2.0), Agent-Native web edition, with our Flag fractional edges mod, using a made-up sheet of 18 icons. We trimmed static pauses and added the pointer.",
  });
}
credits.set("/store-preview/mods/squoosh-crop-freely.mp4", {
  prefix: "Photo by ",
  maker: "Tingwei Zhang on Unsplash",
  href: "https://unsplash.com/photos/majestic-snow-capped-matterhorn-peak-under-a-clear-blue-sky-3GQEHUHzghw",
  suffix: ". Cropped.",
});
credits.set("/store-preview/apps/texturecraft-clip.mp4", {
  prefix: "Recorded in ",
  maker: "TextureCraft 0.7.3",
  href: "https://github.com/storytold/texturecraft",
  suffix:
    " (MIT or Apache-2.0) web edition orbiting an invented vase model and changing a material slider. We captured it frame by frame, sped it up and added the pointer.",
});
credits.set("/store-preview/apps/mailcraft-clip.mp4", {
  prefix: "Recorded in ",
  maker: "MailCraft 0.17.1",
  href: "https://github.com/UCSLabs/mailcraft",
  suffix:
    " (MIT or Apache-2.0) web edition replying to a message in MailCraft’s built-in demo mailbox. We captured it frame by frame, sped it up and added the pointer.",
});
credits.set("/store-preview/mods/texturecraft-budget-maps.mp4", {
  prefix: "Recorded in ",
  maker: "TextureCraft 0.7.3",
  href: "https://github.com/storytold/texturecraft",
  suffix:
    " (MIT or Apache-2.0) web edition running the Budget maps mod on an invented vase stand model. We captured it frame by frame, sped it up and added the pointer.",
});
credits.set("/store-preview/mods/texturecraft-check-seams.mp4", {
  prefix: "Recorded in ",
  maker: "TextureCraft 0.7.3",
  href: "https://github.com/storytold/texturecraft",
  suffix:
    " (MIT or Apache-2.0) web edition running the Check seams mod on an invented vase model. We captured it frame by frame, sped it up and added the pointer.",
});
credits.set("/store-preview/mods/squoosh-batch-compression.mp4", {
  prefix: "Recorded in ",
  maker: "Squoosh",
  href: "https://github.com/GoogleChromeLabs/squoosh",
  suffix:
    " (Apache-2.0) web edition running the Batch compression mod on three sample photos: ",
  more: [
    { prefix: "", ...flowers, maker: "Snapdragons", suffix: highsmith },
    { prefix: "; ", ...matterhorn, suffix: " by Tingwei Zhang on Unsplash" },
    {
      prefix: "; ",
      maker: "Chlosyne lacinia butterfly",
      href: "https://commons.wikimedia.org/wiki/File:Chlosyne_lacinia.jpg",
      suffix:
        " by Wilfredo Rodríguez, CC0. We captured it frame by frame, sped it up and added the pointer.",
    },
  ],
});
credits.set("/store-preview/apps/filmcraft-clip.mp4", {
  prefix: "",
  maker: "FilmCraft’s built-in demo project",
  href: "https://github.com/storytold/filmcraft",
  suffix: ", by the FilmCraft contributors, MIT or Apache-2.0.",
});
credits.set("/store-preview/apps/figcraft-clip.mp4", {
  prefix:
    "Recorded in FigCraft (MIT or Apache-2.0) web edition dragging the Desert trip card across the Where to next travel cards. We captured it frame by frame, sped it up and added the pointer. Photos: ",
  maker: "saguaro at sunset",
  href: "https://www.loc.gov/item/2018703803/",
  suffix: "",
  more: [
    { prefix: ", ", ...heceta },
    { prefix: ", ", ...flowers },
    {
      prefix: " and ",
      maker: "Houston at night",
      href: "https://www.loc.gov/item/2011630476/",
      suffix:
        highsmith +
        ". All cropped. The clip shows our own build of FigCraft with mods in it, not an untouched download.",
    },
  ],
});
credits.set("/store-preview/apps/hyperframes-clip.mp4", {
  prefix: "Footage: ",
  maker: "Aerial imagery of fjords and rivers in Arctic Norway",
  href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
  suffix: " by anotherview, ",
  more: [
    {
      prefix: "",
      maker: "CC BY 3.0",
      href: "https://creativecommons.org/licenses/by/3.0/",
      suffix: ". Shortened, darkened, with titles and a chart added by us.",
    },
  ],
});
credits.set("/store-preview/guides/kdenlive/main-kdenlive.webp", {
  prefix: "Footage: ",
  maker: "Aerial imagery of fjords and rivers in Arctic Norway",
  href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
  suffix: " by anotherview, ",
  more: [
    {
      prefix: "",
      maker: "CC BY 3.0",
      href: "https://creativecommons.org/licenses/by/3.0/",
      suffix: ".",
    },
  ],
});
credits.set("/store-preview/apps/photocraft-clip.mp4", {
  prefix:
    "Katsushika Hokusai, Under the Wave off Kanagawa. Public domain, Metropolitan Museum of Art reproduction via ",
  maker: "Wikimedia Commons",
  href: "https://commons.wikimedia.org/wiki/File:Tsunami_by_hokusai_19th_century.jpg",
  suffix: ".",
});
credits.set("/store-preview/apps/lightcraft-clip.mp4", {
  prefix: "Photo by ",
  maker: "Tingwei Zhang on Unsplash",
  href: "https://unsplash.com/photos/majestic-snow-capped-matterhorn-peak-under-a-clear-blue-sky-3GQEHUHzghw",
  suffix:
    ". Cropped. Small demo pictures included with LightCraft, MIT or Apache-2.0.",
});
credits.set("/store-preview/guides/photocraft/photocraft-hue-clip.mp4", {
  prefix: "Photo: Flowers at the Desert Botanical Garden, Phoenix, Arizona. ",
  maker: "Carol M. Highsmith Archive, Library of Congress",
  href: "https://www.loc.gov/item/2011634320/",
  suffix: ", Prints and Photographs Division. Cropped.",
});
credits.set("/store-preview/guides/lightroom/lightcraft-grid-clip.mp4", {
  prefix: "Photos: ",
  ...flowers,
  more: [
    { prefix: " and ", ...heceta, suffix: highsmith },
    {
      prefix: "; ",
      ...matterhorn,
      suffix:
        " by Tingwei Zhang on Unsplash. All cropped. Small demo pictures included with LightCraft, MIT or Apache-2.0.",
    },
  ],
});
credits.set("/store-preview/apps/vectorcraft-clip.mp4", {
  prefix: "Artwork by the ",
  maker: "VectorCraft contributors",
  href: "https://github.com/storytold/vectorcraft",
  suffix: ", MIT OR Apache-2.0.",
});
// The two Sheet pictures appear together. Credit both once under the result.
for (const file of [
  "photocraft-keep-the-warp.mp4",
  "photocraft-keep-the-warp.webp",
]) {
  credits.set("/store-preview/mods/" + file, {
    prefix: "Sheet layer. Bug Nebula (NGC 6302), edited, by ",
    maker: "ESA/NASA and Albert Zijlstra",
    href: "https://esahubble.org/images/heic0407a/",
    more: [
      {
        prefix: ". Messier 17, warped in the modded result, by ",
        maker:
          "European Space Agency, NASA, and J. Hester (Arizona State University)",
        href: "https://esahubble.org/images/heic0305a/",
      },
      {
        prefix: ". Both images licensed under ",
        maker: "CC BY 4.0",
        href: "https://creativecommons.org/licenses/by/4.0/",
        suffix: ".",
      },
    ],
  });
}
credits.set("/store-preview/mods/photocraft-check-fringes.mp4", {
  prefix: "Photo: Heceta Head Lighthouse, Yachats, Oregon. ",
  maker: "Carol M. Highsmith Archive, Library of Congress",
  href: "https://www.loc.gov/item/2011630340/",
  suffix:
    ", Prints and Photographs Division. Cropped. Recorded in PhotoCraft 0.24.6 (MIT or Apache-2.0, web edition) with the Check fringes mod. We captured it frame by frame, sped it up and added the pointer.",
});
credits.set("/store-preview/mods/vscode-agent-workbench.mp4", {
  prefix: "",
  maker:
    "Agent Workbench in VS Code’s Agents window. The project is made up, and the conversation was prepared for this clip.",
});
credits.set("/store-preview/mods/vectorcraft-compare-gaps.mp4", {
  prefix: "",
  maker: "Icons by Phosphor Icons, MIT License. Arrangement by us.",
});
credits.set("/store-preview/apps/opendesign-clip.mp4", {
  prefix: "Hero photo: ",
  maker: "Carol M. Highsmith Archive, Library of Congress",
  href: "https://www.loc.gov/item/2018701505/",
  suffix:
    ", Prints and Photographs Division (no known restrictions on publication, cropped). Sample page copy is invented. ",
  more: [
    {
      prefix: "",
      maker: "OpenDesign",
      href: "https://github.com/nexu-io/open-design",
      suffix: " (Apache-2.0).",
    },
  ],
});
credits.set("/store-preview/apps/jsoncrack-clip.mp4", {
  prefix:
    "Recorded on jsoncrack.com/editor with JSON Crack’s built-in “fruits” sample dataset (Apache-2.0, ",
  maker: "JSON Crack",
  href: "https://github.com/AykutSarac/jsoncrack.com",
  suffix: ").",
});
credits.set("/store-preview/mods/univer-split-rows.mp4", {
  prefix: "",
  maker:
    "Univer Sheets with our Split rows mod (both Apache-2.0). The events and guests are made up. The pointer was drawn in and follows the real mouse.",
});
credits.set("/store-preview/apps/soundcraft-clip.mp4", {
  prefix: "",
  maker: "Music tracks generated by us. Cropped. Pause at the end shortened.",
});
credits.set("/store-preview/apps/soundcraft-clip.webp", {
  prefix: "",
  maker: "Music tracks generated by us.",
});
credits.set("/store-preview/guides/photocraft/photocraft-blend-clip.mp4", {
  prefix: "Photos: ",
  ...matterhorn,
  suffix: " by Tingwei Zhang on Unsplash; ",
  more: [{ prefix: "", ...heceta, suffix: highsmith + ". Both cropped." }],
});
credits.set("/store-preview/guides/lightroom/lightcraft-temp-clip.mp4", {
  prefix: "Photo: Horses at the Cannon Quarter Horse Ranch near Venus, Texas. ",
  maker: "Carol M. Highsmith Archive, Library of Congress",
  href: "https://www.loc.gov/item/2015630916/",
  suffix:
    ", Prints and Photographs Division. Small demo pictures included with LightCraft, MIT or Apache-2.0.",
});
credits.set("/store-preview/apps/deckcraft-clip.mp4", {
  prefix: "Photos: ",
  ...heceta,
  more: [
    { prefix: ", ", ...montara },
    { prefix: ", ", ...arena },
    { prefix: " and ", ...flowers, suffix: highsmith },
    {
      prefix: "; ",
      ...matterhorn,
      suffix: " by Tingwei Zhang on Unsplash. All cropped.",
    },
  ],
});
credits.set("/store-preview/apps/deckcraft-clip.webp", {
  prefix: "Photos: ",
  ...heceta,
  more: [
    { prefix: ", ", ...montara },
    { prefix: ", ", ...arena },
    { prefix: " and ", ...flowers, suffix: highsmith },
    {
      prefix: "; ",
      ...matterhorn,
      suffix: " by Tingwei Zhang on Unsplash. All cropped.",
    },
  ],
});
credits.set("/store-preview/apps/pdfcraft-clip.mp4", {
  prefix:
    "Recorded in PdfCraft 0.23.2 (MIT or Apache-2.0) web edition organizing the TravelGuide photo pages. We captured it frame by frame, sped it up and added the pointer. Photos: ",
  ...heceta,
  more: [
    { prefix: ", ", ...montara },
    { prefix: ", ", ...arena },
    { prefix: ", ", ...flowers },
    { prefix: " and ", ...sunset, suffix: highsmith },
    {
      prefix: "; ",
      ...matterhorn,
      suffix: " by Tingwei Zhang on Unsplash. All cropped.",
    },
  ],
});
credits.set("/store-preview/apps/pdfcraft-clip.webp", {
  prefix:
    "Recorded in PdfCraft 0.23.2 (MIT or Apache-2.0) web edition organizing the TravelGuide photo pages. We captured it frame by frame, sped it up and added the pointer. Photos: ",
  ...heceta,
  more: [
    { prefix: ", ", ...montara },
    { prefix: ", ", ...arena },
    { prefix: ", ", ...flowers },
    { prefix: " and ", ...sunset, suffix: highsmith },
    {
      prefix: "; ",
      ...matterhorn,
      suffix: " by Tingwei Zhang on Unsplash. All cropped.",
    },
  ],
});
credits.set("/store-preview/mods/super-productivity-focus3.mp4", {
  prefix: "",
  maker: "Sample tasks made up by us.",
});
credits.set("/store-preview/mods/openpencil-remap-fonts.mp4", {
  prefix:
    "Poster made by us. Mountain image: Katsushika Hokusai, Rain Below the Mountain, early 1830s. ",
  maker: "Cleveland Museum of Art",
  href: "https://clevelandart.org/art/1940.1002",
  suffix: ", CC0 (1940.1002). Cropped.",
});
credits.set("/store-preview/mods/pdfcraft-find-blanks.mp4", {
  prefix: "Photos: ",
  ...heceta,
  more: [
    {
      prefix: ", ",
      maker: "saguaro in the Sonoran Desert",
      href: "https://www.loc.gov/item/2018703803/",
    },
    {
      prefix: " and ",
      maker: "horses near Venus, Texas",
      href: "https://www.loc.gov/item/2015630916/",
      suffix: highsmith,
    },
    {
      prefix:
        ". Painting: Frederic Edwin Church, Twilight in the Wilderness, 1860. ",
      maker: "Cleveland Museum of Art",
      href: "https://clevelandart.org/art/1965.233",
      suffix: ", CC0 (1965.233). All cropped.",
    },
  ],
});
credits.set("/store-preview/mods/lightcraft-blink-compare.mp4", {
  prefix: "Photo by ",
  maker: "Tingwei Zhang on Unsplash",
  href: "https://unsplash.com/photos/majestic-snow-capped-matterhorn-peak-under-a-clear-blue-sky-3GQEHUHzghw",
  suffix: ". Cropped. Black-and-white version by us.",
});
credits.set("/store-preview/guides/illustrator/vectorcraft-sail-clip.mp4", {
  prefix: "",
  maker: "Artwork by us.",
});
credits.set("/store-preview/guides/illustrator/vectorcraft-sail-clip.webp", {
  prefix: "",
  maker: "Artwork by us.",
});
credits.set(
  "/store-preview/guides/photocraft/photocraft-black-white-clip.mp4",
  {
    prefix: "Photo: Flowers at the Desert Botanical Garden, Phoenix, Arizona. ",
    maker: "Carol M. Highsmith Archive, Library of Congress",
    href: "https://www.loc.gov/item/2011634320/",
    suffix: ", Prints and Photographs Division. Cropped.",
  },
);
credits.set("/store-preview/guides/word/wordcraft-report-clip.mp4", {
  prefix:
    "Recorded in WordCraft 0.21.0 (MIT or Apache-2.0, web edition). We captured it frame by frame and sped it up. Photo: Yosemite Valley, California. ",
  maker: "Carol M. Highsmith Archive, Library of Congress",
  href: "https://www.loc.gov/item/2011634720/",
  suffix: ", Prints and Photographs Division. Cropped.",
});
credits.set("/store-preview/guides/word/wordcraft-report-clip.webp", {
  prefix:
    "Recorded in WordCraft 0.21.0 (MIT or Apache-2.0, web edition). We captured it frame by frame and sped it up. Photo: Yosemite Valley, California. ",
  maker: "Carol M. Highsmith Archive, Library of Congress",
  href: "https://www.loc.gov/item/2011634720/",
  suffix: ", Prints and Photographs Division. Cropped.",
});
for (const report of [
  "/store-preview/guides/onlyoffice/report-onlyoffice.webp",
  "/store-preview/guides/word/report-onlyoffice.webp",
])
  credits.set(report, {
    prefix: "Photo: Yosemite Valley, California. ",
    maker: "Carol M. Highsmith Archive, Library of Congress",
    href: "https://www.loc.gov/item/2011634720/",
    suffix: ", Prints and Photographs Division. Cropped.",
  });
credits.set("/store-preview/guides/figma-alternatives/figcraft-sun-clip.mp4", {
  prefix: "",
  maker: "Artwork by us.",
});
credits.set("/store-preview/guides/figcraft/figcraft-cards-clip.mp4", {
  prefix: "Photos: ",
  maker: "Point Arena Lighthouse, California",
  href: arena.href,
  suffix: "",
  more: [
    {
      prefix: "; ",
      maker: "hydrangeas, Vermont",
      href: "https://www.loc.gov/item/2017882357/",
    },
    {
      prefix: "; ",
      maker: "desert sunset, Yuma County, Arizona",
      href: sunset.href,
    },
    {
      prefix: "; ",
      maker: "Conservatory of Flowers, San Francisco",
      href: "https://www.loc.gov/item/2013630075/",
    },
    {
      prefix: "; ",
      maker: "butterfly, Missouri",
      href: "https://www.loc.gov/item/2020742760/",
    },
    {
      prefix: "; ",
      maker: "horses near Venus, Texas",
      href: "https://www.loc.gov/item/2015630916/",
      suffix:
        ". Carol M. Highsmith Archive, Library of Congress, Prints and Photographs Division. Cropped.",
    },
  ],
});
const hackRpi = {
  prefix: "HackRPI 2024 mobile app design: ",
  maker: "hack-rpi/Figma-Designs-2024, commit 8984a333",
  href: "https://github.com/hack-rpi/Figma-Designs-2024/tree/8984a33349d133cefbdf78a42a462442acaac145",
  suffix: ", © 2024 HackRPI, ",
};
const hackRpiLicense = {
  prefix: "",
  maker: "MIT license",
  href: "https://github.com/hack-rpi/Figma-Designs-2024/blob/8984a33349d133cefbdf78a42a462442acaac145/LICENSE",
};
credits.set("/store-preview/guides/figcraft/mentor-queue-original.webp", {
  ...hackRpi,
  more: [{ ...hackRpiLicense, suffix: ". Captured in Figma. Cropped." }],
});
credits.set("/store-preview/guides/figcraft/mentor-queue-returned.webp", {
  ...hackRpi,
  more: [
    {
      ...hackRpiLicense,
      suffix:
        ". We added “- Linux edition” to the heading in FigCraft web 0.20.0. Captured in Figma. Cropped.",
    },
  ],
});
credits.set("/store-preview/guides/figcraft/figcraft-resize-clip.mp4", {
  prefix: "Painting: Frederic Edwin Church, Twilight in the Wilderness, 1860. ",
  maker: "Cleveland Museum of Art",
  href: "https://clevelandart.org/art/1965.233",
  suffix: ", CC0 (1965.233). Cropped.",
});
credits.set("/store-preview/guides/indesign/designcraft-sun-clip.mp4", {
  prefix: "Print: Katsushika Hokusai, South Wind, Clear Sky, early 1830s. ",
  maker: "Cleveland Museum of Art",
  href: "https://clevelandart.org/art/1930.189",
  suffix: ", CC0 (1930.189). Cropped. We added the red sun.",
});
credits.set(
  "/store-preview/guides/designcraft/designcraft-text-wrap-clip.mp4",
  {
    prefix: "Painting: Emilie Preyer, Still Life with Fruit, 1873. ",
    maker: "Cleveland Museum of Art",
    href: "https://clevelandart.org/art/1915.723",
    suffix: ", CC0 (1915.723).",
  },
);
credits.set(
  "/store-preview/guides/designcraft/designcraft-text-wrap-clip.webp",
  {
    prefix: "Painting: Emilie Preyer, Still Life with Fruit, 1873. ",
    maker: "Cleveland Museum of Art",
    href: "https://clevelandart.org/art/1915.723",
    suffix: ", CC0 (1915.723).",
  },
);
credits.set("/store-preview/apps/compositor-clip.mp4", {
  prefix: "Photo: Heceta Head Lighthouse, Yachats, Oregon. ",
  maker: "Carol M. Highsmith Archive, Library of Congress",
  href: "https://www.loc.gov/item/2011630340/",
  suffix: ", Prints and Photographs Division. Cropped.",
});
credits.set("/store-preview/apps/drawdb-clip.mp4", {
  prefix: "",
  maker: "Sample database made up by us.",
});
credits.set("/store-preview/apps/drawdb-clip.webp", {
  prefix: "",
  maker: "Sample database made up by us.",
});
credits.set("/store-preview/apps/squoosh-clip.mp4", {
  prefix: "Photo: butterfly at the Sophia M. Sachs Butterfly House, Missouri. ",
  maker: "Carol M. Highsmith Archive, Library of Congress",
  href: "https://www.loc.gov/item/2020742760/",
  suffix: ", Prints and Photographs Division. Cropped.",
});
credits.set("/store-preview/guides/lightroom/lightcraft-light-clip.mp4", {
  prefix: "Painting: Emilie Preyer, Still Life with Fruit, 1873. ",
  maker: "Cleveland Museum of Art",
  href: "https://clevelandart.org/art/1915.723",
  suffix: ", CC0 (1915.723). Cropped.",
});
credits.set("/store-preview/guides/lightroom/lightcraft-nightfall-clip.mp4", {
  prefix: "Photo: Point Montara Lighthouse, Montara, California. ",
  maker: "Carol M. Highsmith Archive, Library of Congress",
  href: "https://www.loc.gov/item/2011630359/",
  suffix: ", Prints and Photographs Division. Cropped.",
});

credits.set("/store-preview/apps/immich.webp", {
  prefix: "Photos: ",
  maker:
    "Carol M. Highsmith Archive, Library of Congress, Prints and Photographs Division",
  href: "/store-preview/apps/immich-photo-credits.txt",
  more: [
    {
      prefix: ". Old bus: ",
      maker: "Pablo Garcia Saldaña",
      href: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg",
      suffix: ", CC0 1.0.",
    },
  ],
});
credits.set("/store-preview/apps/immich-2.webp", {
  prefix: "Photos: ",
  maker:
    "Carol M. Highsmith Archive, Library of Congress, Prints and Photographs Division",
  href: "/store-preview/apps/immich-photo-credits.txt",
  suffix: ".",
});
credits.set("/store-preview/apps/immich-3.webp", {
  prefix: "Photo: Heceta Head Lighthouse, Yachats, Oregon. ",
  maker:
    "Carol M. Highsmith Archive, Library of Congress, Prints and Photographs Division",
  href: "https://www.loc.gov/item/2011630340/",
  suffix: ".",
});

// Store listing pictures from our guides. Only the listing’s version has a
// credit here, because the English guides credit the same files themselves.
credits.set(
  "/store-preview/guides/audacity/main-audacity.webp?v=f310e5045c90",
  {
    prefix:
      "Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by ",
    maker: "Kevin MacLeod",
    href: "https://incompetech.com/",
    suffix: ", ",
    more: [
      {
        prefix: "",
        maker: "CC BY 4.0",
        href: "https://creativecommons.org/licenses/by/4.0/",
      },
    ],
  },
);
credit(
  "“Expanding Our View”, NASA and STScI",
  "https://svs.gsfc.nasa.gov/14175",
  "/store-preview/guides/powerpoint/edit-deckcraft.webp?v=1f86b9dfa22e",
  "/store-preview/guides/powerpoint/sorter-deckcraft.webp?v=d5dace78210d",
);
credit(
  "Prints by Katsushika Hokusai, from The Met’s Open Access collection",
  "https://www.metmuseum.org/art/collection/search/45434",
  "/store-preview/guides/onenote/page-notecraft.webp?v=2414b1994c24",
  "/store-preview/guides/onenote/checklist-notecraft.webp?v=26984aea91b4",
);

credits.set("/store-preview/apps/dbeaver.webp?v=0d06dbc19cd9", {
  prefix: "Data: ",
  maker: "Airlines demo database by Postgres Professional",
  href: "https://postgrespro.com/community/demodb",
  suffix: ", MIT",
});

for (const file of [
  "/store-preview/apps/super-productivity-clip.mp4",
  "/store-preview/apps/super-productivity-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Super Productivity",
    href: "https://github.com/super-productivity/super-productivity",
    suffix:
      " (MIT) with made-up tasks. We added the pointer and sped up the clip a little.",
  });
}

for (const file of [
  "/store-preview/apps/stackedit-clip.mp4",
  "/store-preview/apps/stackedit-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "StackEdit",
    href: "https://github.com/benweet/stackedit",
    suffix: " (Apache-2.0) with our own made-up notes.",
  });
}
for (const file of [
  "/store-preview/apps/readest-clip.mp4",
  "/store-preview/apps/readest-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Readest Web",
    href: "https://github.com/readest/readest",
    suffix:
      " (AGPL-3.0) showing Nathaniel Hawthorne’s The Scarlet Letter (1850, public domain) from Readest’s built-in sample library.",
  });
}
for (const file of [
  "/store-preview/guides/drawdb/drawdb-schema-clip.mp4",
  "/store-preview/guides/drawdb/drawdb-schema-clip.webp",
]) {
  credits.set(file, {
    prefix: "Table-moving clip recorded in ",
    maker: "drawDB",
    href: "https://github.com/drawdb-io/drawdb",
    suffix: " (AGPL-3.0) using its built-in Airbnb database schema example.",
  });
}
for (const file of [
  "/store-preview/guides/drawdb/drawdb-edit-clip.mp4",
  "/store-preview/guides/drawdb/drawdb-edit-clip.webp",
]) {
  credits.set(file, {
    prefix: "Add-column clip recorded in ",
    maker: "drawDB 0.20.0",
    href: "https://github.com/drawdb-io/drawdb",
    suffix:
      " (AGPL-3.0), Agent-Native version, with a botanic garden database we made up. We added the pointer and smoothed the playback.",
  });
}

for (const file of [
  "/store-preview/guides/graphviz-review/graphviz-layout-clip.mp4",
  "/store-preview/guides/graphviz-review/graphviz-layout-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded on ",
    maker: "Graphviz Online",
    href: "https://dreampuf.github.io/GraphvizOnline/",
    suffix:
      " (BSD 3-Clause), which draws with Graphviz (Eclipse Public License), using ferry routes we made up. We added the pointer.",
  });
}
for (const file of [
  "/store-preview/guides/kdenlive/kdenlive-play-clip.mp4",
  "/store-preview/guides/kdenlive/kdenlive-play-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Kdenlive 26.12.0",
    href: "https://kdenlive.org/",
    suffix:
      " (GPL-3.0-or-later) on a Mac, with sunset and lighthouse clips we made up.",
  });
}
for (const file of [
  "/store-preview/apps/graphviz-clip.mp4",
  "/store-preview/apps/graphviz-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded on ",
    maker: "Graphviz Online",
    href: "https://dreampuf.github.io/GraphvizOnline/",
    suffix:
      " (BSD 3-Clause), using its built-in cluster sample from Graphviz (Eclipse Public License).",
  });
}
for (const file of [
  "/store-preview/guides/filmcraft/filmcraft-desktop-clip.mp4",
  "/store-preview/guides/filmcraft/filmcraft-desktop-clip.webp",
]) {
  credits.set(file, {
    prefix:
      "Recorded in the FilmCraft 0.21.1 Mac app using its built-in Demo Project (by the ",
    maker: "FilmCraft contributors",
    href: "https://github.com/storytold/filmcraft",
    suffix: ", MIT or Apache-2.0).",
  });
}

for (const file of [
  "/store-preview/apps/code-server-clip.mp4",
  "/store-preview/apps/code-server-clip.webp",
]) {
  credits.set(file, {
    prefix: "Search-and-edit clip recorded in ",
    maker: "code-server 4.150.0",
    href: "https://github.com/coder/code-server",
    suffix:
      " (MIT) on a sample TypeScript file we made. We added the pointer and trimmed pauses between edits.",
  });
}
for (const file of [
  "/store-preview/apps/code-server-fold-clip.mp4",
  "/store-preview/apps/code-server-fold-clip.webp",
]) {
  credits.set(file, {
    prefix: "Code-folding clip recorded in ",
    maker: "code-server 4.150.0",
    href: "https://github.com/coder/code-server",
    suffix:
      " (MIT) on a sample TypeScript file we made. We added the pointer and trimmed pauses between actions.",
  });
}
for (const file of [
  "/store-preview/guides/word/wordcraft-italic-clip.mp4",
  "/store-preview/guides/word/wordcraft-italic-clip.webp",
]) {
  credits.set(file, {
    prefix: "Italic-formatting clip recorded in ",
    maker: "WordCraft 0.21.0",
    href: "https://github.com/storytold/wordcraft",
    suffix:
      " (MIT or Apache-2.0, Agent-Native web edition) using its built-in handbook template. We added the pointer and smoothed the playback.",
  });
}
for (const file of [
  "/store-preview/guides/squoosh/squoosh-quality-clip.mp4",
  "/store-preview/guides/squoosh/squoosh-quality-clip.webp",
]) {
  credits.set(file, {
    prefix:
      "Recorded in Squoosh (Apache-2.0). Photo: Heceta Head Lighthouse, Yachats, Oregon. ",
    maker: "Carol M. Highsmith Archive, Library of Congress",
    href: "https://www.loc.gov/item/2011630340/",
    suffix: ", Prints and Photographs Division.",
  });
}

for (const file of [
  "/store-preview/apps/openslide-clip.mp4",
  "/store-preview/apps/openslide-clip.webp",
]) {
  credits.set(file, {
    prefix: "Slide-switching clip recorded in ",
    maker: "Open Slide",
    href: "https://github.com/open-slide/open-slide",
    suffix:
      " (MIT), Agent-Native version. We made the sample deck, and its claims and numbers are made up. We added the pointer.",
  });
}
for (const file of [
  "/store-preview/apps/openslide-notes-clip.mp4",
  "/store-preview/apps/openslide-notes-clip.webp",
]) {
  credits.set(file, {
    prefix: "Speaker-notes clip recorded in ",
    maker: "Open Slide",
    href: "https://github.com/open-slide/open-slide",
    suffix:
      " (MIT), Agent-Native version. We made the sample deck, and its claims and numbers are made up. We added the pointer and smoothed the playback.",
  });
}
for (const file of [
  "/store-preview/apps/syncthing-clip.mp4",
  "/store-preview/apps/syncthing-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Syncthing 2.2.0",
    href: "https://github.com/syncthing/syncthing",
    suffix:
      " (MPL-2.0) with a made-up Harbor notes folder, in a separate setup from our two-copy test. We added the pointer.",
  });
}
for (const file of [
  "/store-preview/apps/memos-clip.mp4",
  "/store-preview/apps/memos-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded signed out on the public ",
    maker: "Memos demo",
    href: "https://github.com/usememos/memos",
    suffix: " (MIT, demo.usememos.com) with its built-in sample notes.",
  });
}
for (const file of [
  "/store-preview/apps/openpencil-clip.mp4",
  "/store-preview/apps/openpencil-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in our own build of ",
    maker: "OpenPencil",
    href: "https://openpencil.dev/",
    suffix:
      " (MIT) with our mods in it, on a sample card we made. One mod shows: the “PNG 1x · 2x · 3x + SVG” export button. We cut the pauses between edits.",
  });
}
for (const file of [
  "/store-preview/apps/markmap-clip.mp4",
  "/store-preview/apps/markmap-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Markmap",
    href: "https://github.com/markmap/markmap",
    suffix:
      " (MIT, markmap.js.org/editor) on a sample outline we made. We cut the pauses between edits.",
  });
}
for (const file of [
  "/store-preview/guides/excalidraw/excalidraw-stroke-clip.mp4",
  "/store-preview/guides/excalidraw/excalidraw-stroke-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Excalidraw",
    href: "https://github.com/excalidraw/excalidraw",
    suffix: " (MIT). We added the pointer.",
  });
}
for (const file of [
  "/store-preview/guides/pdfcraft/pdfcraft-rotate-clip.mp4",
  "/store-preview/guides/pdfcraft/pdfcraft-rotate-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "PdfCraft 0.23.2",
    href: "https://github.com/storytold/pdfcraft",
    suffix:
      " (MIT or Apache-2.0) with a made-up three-page sample PDF. We added the pointer and trimmed pauses between clicks.",
  });
}
for (const [id, desc] of [
  [
    "univer-highlight-duplicates",
    "Highlight duplicates mod on a made-up guest list. We added the pointer and trimmed pauses between clicks.",
  ],
  [
    "univer-keep-latest",
    "Keep latest mod on a made-up inventory sheet. We added the pointer and trimmed pauses between clicks.",
  ],
]) {
  for (const file of [
    `/store-preview/mods/${id}.mp4`,
    `/store-preview/mods/${id}-result.webp`,
  ]) {
    credits.set(file, {
      prefix: "Recorded in ",
      maker: "Univer Sheets",
      href: "https://github.com/dream-num/univer",
      suffix: ` (Apache-2.0) with our ${desc}`,
    });
  }
}

for (const file of [
  "/store-preview/apps/gridcraft-clip.mp4",
  "/store-preview/apps/gridcraft-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "GridCraft 0.20.0",
    href: "https://github.com/storytold/gridcraft",
    suffix:
      " (MIT or Apache-2.0, Agent-Native web edition) on a sample table we made. We added the pointer and trimmed pauses between edits.",
  });
}
for (const file of [
  "/store-preview/guides/super-productivity/super-productivity-priority-clip.mp4",
  "/store-preview/guides/super-productivity/super-productivity-priority-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded signed out in ",
    maker: "Super Productivity",
    href: "https://github.com/super-productivity/super-productivity",
    suffix:
      " (MIT, app.super-productivity.com) on a sample task list we made. We added the pointer dot.",
  });
}
for (const [id, desc] of [
  [
    "univer-formula-auditor",
    "Audit formulas mod on a sample price sheet we made. We added the pointer and trimmed pauses between clicks.",
  ],
  [
    "univer-quick-pivot",
    "Quick pivot mod on a sample warehouse sheet we made. We added the pointer and trimmed pauses between clicks.",
  ],
  [
    "univer-compare-sheets",
    "Compare sheets mod on sample stock sheets we made. We added the pointer and trimmed pauses between clicks.",
  ],
]) {
  for (const file of [
    `/store-preview/mods/${id}.mp4`,
    `/store-preview/mods/${id}-result.webp`,
  ]) {
    credits.set(file, {
      prefix: "Recorded in ",
      maker: "Univer Sheets",
      href: "https://github.com/dream-num/univer",
      suffix: ` (Apache-2.0) with our ${desc}`,
    });
  }
}
for (const file of [
  "/store-preview/mods/openslide-loop-slides.mp4",
  "/store-preview/mods/openslide-loop-slides-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Open Slide",
    href: "https://github.com/open-slide/open-slide",
    suffix:
      " (MIT), Agent-Native version, with our Loop slides mod. We made the sample deck, and its claims and numbers are made up. We added the pointer and smoothed the playback.",
  });
}
for (const file of [
  "/store-preview/mods/squoosh-choose-background.mp4",
  "/store-preview/mods/squoosh-choose-background-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Squoosh",
    href: "https://github.com/GoogleChromeLabs/squoosh",
    suffix:
      " (Apache-2.0) with our Choose background mod and a sample logo we made. We added the pointer and trimmed pauses between clicks.",
  });
}

for (const file of [
  "/store-preview/guides/audition/soundcraft-zoom-clip.mp4",
  "/store-preview/guides/audition/soundcraft-zoom-clip.webp",
]) {
  credits.set(file, {
    prefix: "Waveform-zoom clip recorded in ",
    maker: "SoundCraft 0.21.0",
    href: "https://github.com/storytold/soundcraft",
    suffix:
      " (MIT or Apache-2.0), web edition, with its built-in Midnight Groove session and a made-up harbor-arpeggio.wav track. We added the pointer and smoothed the playback.",
  });
}
for (const file of [
  "/store-preview/guides/figcraft/figcraft-radius-clip.mp4",
  "/store-preview/guides/figcraft/figcraft-radius-clip.webp",
]) {
  credits.set(file, {
    prefix: "Corner-radius clip recorded in ",
    maker: "FigCraft",
    href: "https://github.com/storytold/figcraft",
    suffix:
      " (MIT or Apache-2.0), web edition. We added the pointer and trimmed pauses between clicks.",
  });
}
for (const file of [
  "/store-preview/guides/lightroom/lightcraft-exposure-clip.mp4",
  "/store-preview/guides/lightroom/lightcraft-exposure-clip.webp",
]) {
  credits.set(file, {
    prefix: "Exposure-slider clip recorded in ",
    maker: "LightCraft",
    href: "https://github.com/storytold/lightcraft",
    suffix:
      " (MIT or Apache-2.0), web edition, on its built-in LC01347 sample picture. We added the pointer and smoothed the playback.",
  });
}
for (const file of [
  "/store-preview/apps/openpencil-badge-clip.mp4",
  "/store-preview/apps/openpencil-badge-clip.webp",
]) {
  credits.set(file, {
    prefix: "Badge-fill clip recorded in our own build of ",
    maker: "OpenPencil",
    href: "https://openpencil.dev/",
    suffix:
      " (MIT) with our mods in it, on a sample card we made. One mod shows: the “PNG 1x · 2x · 3x + SVG” export button. We added the pointer and trimmed pauses between clicks.",
  });
}

for (const file of [
  "/store-preview/apps/actual-budget-clip.mp4",
  "/store-preview/apps/actual-budget-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in our own build of ",
    maker: "Actual Budget",
    href: "https://github.com/actualbudget/actual",
    suffix:
      " (MIT) with a made-up Everyday budget account and sample transaction. We added the pointer and trimmed pauses between clicks.",
  });
}
for (const file of [
  "/store-preview/guides/photocraft/photocraft-brightness-clip.mp4",
  "/store-preview/guides/photocraft/photocraft-brightness-clip.webp",
]) {
  credits.set(file, {
    prefix: "Brightness-slider clip recorded in ",
    maker: "PhotoCraft",
    href: "https://github.com/storytold/photocraft",
    suffix:
      " (MIT or Apache-2.0), web edition, on a made-up harbor-photo.png sample image. We added the pointer and smoothed the playback.",
  });
}
for (const file of [
  "/store-preview/guides/squoosh/squoosh-resize-clip.mp4",
  "/store-preview/guides/squoosh/squoosh-resize-clip.webp",
]) {
  credits.set(file, {
    prefix: "Resize clip recorded in our own build of ",
    maker: "Squoosh",
    href: "https://squoosh.app",
    suffix:
      " (Apache-2.0) with our mods in it, on a made-up harbor-photo.png sample image. Two mods show in the panel: Crop and Limit size. We added the pointer, trimmed pauses and smoothed the playback.",
  });
}
for (const file of [
  "/store-preview/mods/openslide-speaker-teleprompter.mp4",
  "/store-preview/mods/openslide-speaker-teleprompter-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "OpenSlide 2.6.0",
    href: "https://github.com/open-slide/open-slide",
    suffix:
      " (MIT), Agent-Native web edition, with our Speaker teleprompter mod, using the starter Product Launch Brief deck and a made-up speaker note. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/actual-budget-check-balances.mp4",
  "/store-preview/mods/actual-budget-check-balances-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Actual Budget 26.12.0",
    href: "https://github.com/actualbudget/actual",
    suffix:
      " (MIT) with our Check balances mod using a made-up YNAB export file read locally with nothing imported. We added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/actual-budget-find-repeats.mp4",
  "/store-preview/mods/actual-budget-find-repeats-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Actual Budget 26.12.0",
    href: "https://github.com/actualbudget/actual",
    suffix:
      " (MIT) with our Find possible duplicates mod on a made-up Everyday account with sample rows. We added the pointer.",
  });
}
for (const file of [
  "/store-preview/guides/word/wordcraft-align-clip.mp4",
  "/store-preview/guides/word/wordcraft-align-clip.webp",
]) {
  credits.set(file, {
    prefix: "Heading-alignment clip recorded in ",
    maker: "WordCraft 0.21.0",
    href: "https://github.com/storytold/wordcraft",
    suffix:
      " (MIT), Agent-Native web edition, on the built-in Open Studio Handbook sample document. We added the pointer and trimmed pauses.",
  });
}
for (const file of [
  "/store-preview/guides/word/wordcraft-list-clip.mp4",
  "/store-preview/guides/word/wordcraft-list-clip.webp",
]) {
  credits.set(file, {
    prefix: "Bulleted-list clip recorded in ",
    maker: "WordCraft 0.21.0",
    href: "https://github.com/storytold/wordcraft",
    suffix:
      " (MIT), Agent-Native web edition, with a made-up Harbor checklist memo. We added the pointer and trimmed pauses.",
  });
}
for (const file of [
  "/store-preview/mods/pireel-import-captions.mp4",
  "/store-preview/mods/pireel-import-captions-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Pireel 0.1.0",
    href: "https://github.com/pireel/pireel",
    suffix:
      " (AGPL-3.0), Agent-Native Store build, with our Import captions mod. We made the sample test-bars clip and captions, trimmed pauses, and added the pointer.",
  });
}
for (const file of [
  "/store-preview/guides/pdfcraft/pdfcraft-page-jump-clip.mp4",
  "/store-preview/guides/pdfcraft/pdfcraft-page-jump-clip.webp",
]) {
  credits.set(file, {
    prefix: "Page-selection clip recorded in ",
    maker: "PdfCraft 0.23.2",
    href: "https://github.com/storytold/pdfcraft",
    suffix:
      " (MIT or Apache-2.0), Agent-Native web edition. We made the two-page sample PDF, trimmed pauses, and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/openpencil-merge-shades.mp4",
  "/store-preview/mods/openpencil-merge-shades-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in a local ",
    maker: "OpenPencil",
    href: "https://github.com/open-pencil/open-pencil",
    suffix:
      " web build (MIT) with our Merge shades mod (the Export sets mod button is also visible in the Export panel). We made the sample swatches and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/openpencil-export-sets.mp4",
  "/store-preview/mods/openpencil-export-sets-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in a local ",
    maker: "OpenPencil",
    href: "https://github.com/open-pencil/open-pencil",
    suffix:
      " web build (MIT) with our Export sets mod. We made the sample card, trimmed pauses, and added the pointer.",
  });
}
for (const file of [
  "/store-preview/guides/gridcraft/gridcraft-fill-clip.mp4",
  "/store-preview/guides/gridcraft/gridcraft-fill-clip.webp",
]) {
  credits.set(file, {
    prefix: "Header-fill clip recorded in ",
    maker: "GridCraft 0.20.0",
    href: "https://github.com/storytold/gridcraft",
    suffix:
      " (MIT or Apache-2.0), Agent-Native web edition. We made the sample table, trimmed pauses, and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/excalidraw-export-grid.mp4",
  "/store-preview/mods/excalidraw-export-grid-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in a local ",
    maker: "Excalidraw",
    href: "https://github.com/excalidraw/excalidraw",
    suffix:
      " web build (MIT) with our Export grid mod. We drew the sample shapes and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/lightcraft-focus-peaking.mp4",
  "/store-preview/mods/lightcraft-focus-peaking-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "LightCraft 0.23.0",
    href: "https://github.com/storytold/lightcraft",
    suffix:
      " (MIT or Apache-2.0), Agent-Native web edition, with our Focus peaking mod (and our Darkroom theme mod active in this build), using LightCraft’s built-in synthetic sample photo. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/apps/pireel-clip.mp4",
  "/store-preview/apps/pireel-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Pireel 0.1.0",
    href: "https://github.com/pireel/pireel",
    suffix:
      " (AGPL-3.0-only), Agent-Native web edition (with our Import captions and Find and replace mod buttons visible in the left sidebar), using made-up sample text. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/univer-unpivot-columns.mp4",
  "/store-preview/mods/univer-unpivot-columns-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Univer Sheets 1.6.3",
    href: "https://github.com/dream-num/univer",
    suffix:
      " (Apache-2.0), Agent-Native web edition, with our Unpivot columns mod (other Agent-Native Univer mod items also appear in the right-click menu in this build), using made-up sample table data. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/graphviz-trace-branch.mp4",
  "/store-preview/mods/graphviz-trace-branch-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Graphviz Online 2026.12.18",
    href: "https://github.com/dreampuf/GraphvizOnline",
    suffix:
      " (BSD 3-Clause), Agent-Native web edition, with our Trace branch mod, using its built-in cluster sample from Graphviz (Eclipse Public License). We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/graphviz-shortest-route.mp4",
  "/store-preview/mods/graphviz-shortest-route-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Graphviz Online 2026.12.18",
    href: "https://github.com/dreampuf/GraphvizOnline",
    suffix:
      " (BSD 3-Clause), Agent-Native web edition, with our Shortest route mod, using its built-in cluster sample from Graphviz (Eclipse Public License). We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/openslide-speaker-notes.mp4",
  "/store-preview/mods/openslide-speaker-notes-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "OpenSlide 2.6.0",
    href: "https://github.com/open-slide/open-slide",
    suffix:
      " (MIT), Agent-Native web edition, with our Rehearse slide timing mod, using the built-in Product Launch Brief starter deck. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/code-server-ask-selection.mp4",
  "/store-preview/mods/code-server-ask-selection-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "code-server 4.150.0",
    href: "https://github.com/coder/code-server",
    suffix:
      " (MIT) with our Ask about selected code mod, using made-up TypeScript sample code. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/code-server-modern-workbench.mp4",
  "/store-preview/mods/code-server-modern-workbench-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "code-server 4.150.0",
    href: "https://github.com/coder/code-server",
    suffix:
      " (MIT) with our Modern Workbench mod, using made-up TypeScript sample code. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/code-server-vertical-tabs.mp4",
  "/store-preview/mods/code-server-vertical-tabs-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "code-server 4.150.0",
    href: "https://github.com/coder/code-server",
    suffix:
      " (MIT) with our Vertical Tabs mod, using made-up TypeScript sample files. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/mailcraft-split-inbox.mp4",
  "/store-preview/mods/mailcraft-split-inbox-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "MailCraft 0.17.1",
    href: "https://github.com/UCSLabs/mailcraft",
    suffix:
      " (MIT or Apache-2.0), Agent-Native web edition, with our Split inbox mod, using MailCraft’s built-in demo mailbox. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/deckcraft-estimate-pacing.mp4",
  "/store-preview/mods/deckcraft-estimate-pacing-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "DeckCraft 0.20.0",
    href: "https://github.com/storytold/deckcraft",
    suffix:
      " (MIT or Apache-2.0), Agent-Native web edition, with our Estimate pacing mod, using DeckCraft’s built-in Northern Lights deck with made-up speaker notes. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/effectcraft-find-busy-frames.mp4",
  "/store-preview/mods/effectcraft-find-busy-frames-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "EffectCraft 0.26.0",
    href: "https://github.com/storytold/effectcraft",
    suffix:
      " (MIT or Apache-2.0), Agent-Native web edition, with our Find busy frames mod (our Find gaps item also appears in the context menu in this build), using EffectCraft’s built-in sample composition. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/hyperframes-zoom-clicks.mp4",
  "/store-preview/mods/hyperframes-zoom-clicks-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "HyperFrames Studio 0.10.42",
    href: "https://github.com/heygen-com/hyperframes",
    suffix:
      " (Apache-2.0), web edition, with our Zoom clicks mod, using a made-up Harbor Ferries screen recording and click log. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/apps/svgedit-clip.mp4",
  "/store-preview/apps/svgedit-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "SVG-Edit 7.5.0",
    href: "https://github.com/SVG-Edit/svgedit",
    suffix:
      " (MIT), editing and saving a harbor drawing we made up. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/svgedit-merge-shades.mp4",
  "/store-preview/mods/svgedit-merge-shades-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "SVG-Edit 7.5.0",
    href: "https://github.com/SVG-Edit/svgedit",
    suffix:
      " (MIT), Agent-Native web edition, with our Merge shades mod, using a made-up sample drawing. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/openpencil-spacing-guides.mp4",
  "/store-preview/mods/openpencil-spacing-guides-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "OpenPencil 0.19.0-beta.1",
    href: "https://github.com/open-pencil/open-pencil",
    suffix:
      " (MIT), Agent-Native web edition, with our Compare gaps mod (our Export sets button is also visible in the Export panel in this build), using a made-up sample of four squares. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/deckcraft-flag-overflow.mp4",
  "/store-preview/mods/deckcraft-flag-overflow-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "DeckCraft 0.20.0",
    href: "https://github.com/storytold/deckcraft",
    suffix:
      " (MIT or Apache-2.0), Agent-Native web edition, with our Flag overflow mod, using the starter Northern Lights deck. We trimmed pauses and added the pointer.",
  });
}

for (const file of [
  "/store-preview/mods/openslide-skip-slides.mp4",
  "/store-preview/mods/openslide-skip-slides-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "OpenSlide 2.6.0",
    href: "https://github.com/open-slide/open-slide",
    suffix:
      " (MIT), Agent-Native web edition, with our Skip slides mod, using the starter Product Launch Brief deck. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/syncthing-test-ignores.mp4",
  "/store-preview/mods/syncthing-test-ignores-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Syncthing 2.2.0",
    href: "https://github.com/syncthing/syncthing",
    suffix:
      " (MPL-2.0), with our Test ignores mod, using a made-up Harbor notes folder. We added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/materialcraft-trace-impact.mp4",
  "/store-preview/mods/materialcraft-trace-impact-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "MaterialCraft 0.5.0",
    href: "https://github.com/storytold/materialcraft",
    suffix:
      " (MIT or Apache-2.0), Agent-Native web edition, with our Trace impact mod, using the built-in Atomic sample. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/soundcraft-select-alternates.mp4",
  "/store-preview/mods/soundcraft-select-alternates-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "SoundCraft 0.21.0",
    href: "https://github.com/storytold/soundcraft",
    suffix:
      " (MIT or Apache-2.0), Agent-Native web edition, with our Select alternates mod (the Strum chords command also appears in the Event menu), using the built-in Midnight Groove demo project. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/soundcraft-strum-chords.mp4",
  "/store-preview/mods/soundcraft-strum-chords-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "SoundCraft 0.21.0",
    href: "https://github.com/storytold/soundcraft",
    suffix:
      " (MIT or Apache-2.0), Agent-Native web edition, with our Strum chords mod (the Select alternates command also appears in the Event menu), using the built-in Midnight Groove demo project. We trimmed pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/guides/figcraft/figcraft-component-before.webp",
  "/store-preview/guides/figcraft/figcraft-component-after.webp",
  "/store-preview/guides/figcraft/figcraft-prototype-link.webp",
  "/store-preview/guides/figcraft/figcraft-prototype-play.webp",
  "/store-preview/guides/figcraft/figcraft-developer.webp",
  "/store-preview/guides/figcraft/figcraft-component-before-close.webp",
  "/store-preview/guides/figcraft/figcraft-component-after-close.webp",
  "/store-preview/guides/figcraft/figcraft-prototype-play-close.webp",
]) {
  credits.set(file, {
    prefix: "Our own build of ",
    maker: "FigCraft web 0.20.0",
    href: "https://github.com/storytold/figcraft",
    suffix:
      " (MIT or Apache-2.0) by the FigCraft contributors, with mods in it. We made the sample design. Photos: Cleveland Museum of Art, CC0.",
  });
}
for (const file of [
  "/store-preview/guides/hyperframes-review/hyperframes-chart-2025.webp",
  "/store-preview/guides/hyperframes-review/hyperframes-chart-2026.webp",
  "/store-preview/guides/hyperframes-review/hyperframes-title.webp",
]) {
  credits.set(file, {
    prefix: "Our own build of ",
    maker: "HyperFrames 0.10.42",
    href: "https://github.com/heygen-com/hyperframes",
    suffix:
      " (Apache-2.0) by the HyperFrames contributors, with mods in it. The project is made up.",
  });
}
credits.set("/store-preview/guides/effectcraft-review/effectcraft-title.webp", {
  prefix: "Our own build of ",
  maker: "EffectCraft 0.26.0",
  href: "https://github.com/storytold/effectcraft",
  suffix:
    " (MIT or Apache-2.0) by the EffectCraft contributors, with mods in it. The project is made up, over a harbor clip we drew.",
});
credits.set("/store-preview/guides/effectcraft-review/effectcraft-3d.webp", {
  prefix: "Our own build of ",
  maker: "EffectCraft 0.26.0",
  href: "https://github.com/storytold/effectcraft",
  suffix:
    " (MIT or Apache-2.0) by the EffectCraft contributors, with mods in it. This is the app’s own demo project.",
});
for (const file of [
  "/store-preview/mods/filmcraft-zoom-clicks.mp4",
  "/store-preview/mods/filmcraft-zoom-clicks-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "FilmCraft 0.21.1",
    href: "https://github.com/storytold/filmcraft",
    suffix:
      " (MIT or Apache-2.0) web edition with Zoom clicks mod, using the built-in Demo Project and three invented CSV click rows; added the pointer overlay.",
  });
}
for (const file of [
  "/store-preview/mods/cadcraft-group-circles.mp4",
  "/store-preview/mods/cadcraft-group-circles-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "CADCraft 0.21.0",
    href: "https://github.com/storytold/cadcraft",
    suffix:
      " (MIT or Apache-2.0) web edition with Group circles mod (Total paths command also in the Tools menu), using an invented three-circle sample drawing; trimmed static pauses and added the pointer overlay.",
  });
}
for (const file of [
  "/store-preview/mods/cadcraft-total-paths.mp4",
  "/store-preview/mods/cadcraft-total-paths-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "CADCraft 0.21.0",
    href: "https://github.com/storytold/cadcraft",
    suffix:
      " (MIT or Apache-2.0) web edition with Total paths mod (Group circles command also in the Tools menu), using an invented three-circle sample drawing; trimmed static pauses and added the pointer overlay.",
  });
}
for (const file of [
  "/store-preview/mods/openpencil-stress-test-text.mp4",
  "/store-preview/mods/openpencil-stress-test-text-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "OpenPencil",
    href: "https://github.com/open-pencil/open-pencil",
    suffix:
      " (MIT, local web build) with Stress test text mod (Export sets button also visible in the Export panel), using an invented Harbor trips board; trimmed static pauses and added the pointer overlay.",
  });
}
for (const file of [
  "/store-preview/apps/ghostty-clip.mp4",
  "/store-preview/apps/ghostty-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Ghostty 1.4.0",
    href: "https://github.com/ghostty-org/ghostty",
    suffix:
      " (MIT) running on macOS with invented harbor TypeScript files and check output; trimmed static pauses.",
  });
}
for (const file of [
  "/store-preview/apps/musescore-clip.mp4",
  "/store-preview/apps/musescore-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "MuseScore Studio 4.7.8",
    href: "https://github.com/musescore/MuseScore",
    suffix:
      " (GPL-3.0-only) playing an invented Harbor Prelude Study piano score; trimmed static pauses.",
  });
}
for (const file of [
  "/store-preview/mods/pireel-correct-all.mp4",
  "/store-preview/mods/pireel-correct-all-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Pireel Studio 0.1.0",
    href: "https://github.com/pireel/pireel",
    suffix:
      " (AGPL-3.0-only) web edition with Find and replace mod (Import captions button also visible in the transcript toolbar), using an invented Harbor Route slide and captions; trimmed static pauses and added the pointer overlay.",
  });
}
for (const file of [
  "/store-preview/mods/excalidraw-insert-equation.mp4",
  "/store-preview/mods/excalidraw-insert-equation-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Excalidraw",
    href: "https://github.com/excalidraw/excalidraw",
    suffix:
      " (MIT, local web build) with Insert equation mod, using an invented standard-deviation board and LaTeX formula; trimmed static pauses and added the pointer overlay.",
  });
}
for (const file of [
  "/store-preview/mods/plannotator-check-overlaps.mp4",
  "/store-preview/mods/plannotator-check-overlaps-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Plannotator 0.29.29",
    href: "https://github.com/backnotprop/plannotator",
    suffix:
      " (Apache-2.0) with Check overlaps mod (Check anchors button also visible in the toolbar), using an invented Harbor app plan document; trimmed static pauses and added the pointer overlay.",
  });
}
for (const file of [
  "/store-preview/mods/plannotator-check-anchors.mp4",
  "/store-preview/mods/plannotator-check-anchors-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Plannotator 0.29.29",
    href: "https://github.com/backnotprop/plannotator",
    suffix:
      " (Apache-2.0) with Check anchors mod, using an invented Harbor app plan document; trimmed static pauses and added the pointer overlay.",
  });
}
for (const file of [
  "/store-preview/mods/memos-split-headings.mp4",
  "/store-preview/mods/memos-split-headings-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Memos 26.11.3",
    href: "https://github.com/usememos/memos",
    suffix:
      " (MIT) with Split headings mod (shows the split preview step only, no memo created), using invented harbor notes; trimmed static pauses and added the pointer overlay.",
  });
}
for (const file of [
  "/store-preview/mods/memos-carry-unfinished.mp4",
  "/store-preview/mods/memos-carry-unfinished-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Memos 26.11.3",
    href: "https://github.com/usememos/memos",
    suffix:
      " (MIT) with Carry unfinished mod, using invented harbor notes; trimmed static pauses and added the pointer overlay.",
  });
}
for (const file of [
  "/store-preview/apps/zed-clip.mp4",
  "/store-preview/apps/zed-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Zed 1.33.0",
    href: "https://github.com/zed-industries/zed",
    suffix:
      " (GPL-3.0-or-later) on macOS, editing a made-up TypeScript harbor project.",
  });
}
for (const file of [
  "/store-preview/apps/t3-clip.mp4",
  "/store-preview/apps/t3-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "T3 Code",
    href: "https://github.com/pingdotgg/t3code",
    suffix:
      " (MIT) in Agent-Native Desktop 0.2.2150 on macOS, with a made-up message that wasn’t sent. We trimmed static pauses.",
  });
}
for (const file of [
  "/store-preview/apps/audacity-clip.mp4",
  "/store-preview/apps/audacity-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Audacity 4.0.2",
    href: "https://github.com/audacity/audacity",
    suffix: " (GPL-3.0-only) on macOS, playing made-up tones.",
  });
}
for (const file of [
  "/store-preview/apps/brave-clip.mp4",
  "/store-preview/apps/brave-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Brave Browser 1.101.68",
    href: "https://github.com/brave/brave-browser",
    suffix: " (MPL-2.0) on macOS, showing a made-up page.",
  });
}
for (const file of [
  "/store-preview/apps/zen-clip.mp4",
  "/store-preview/apps/zen-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Zen Browser 1.27.1b",
    href: "https://github.com/zen-browser/desktop",
    suffix:
      " (MPL-2.0) on macOS, showing a made-up page. We trimmed static pauses.",
  });
}
for (const file of [
  "/store-preview/apps/notecraft-clip.mp4",
  "/store-preview/apps/notecraft-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "NoteCraft",
    href: "https://github.com/AlienTechSoftware/notecraft",
    suffix: " (open source web build), with a made-up note. Photo: ",
    more: [
      {
        prefix: "",
        maker: "Heceta Head Lighthouse",
        href: "https://www.loc.gov/item/2011630340/",
        suffix:
          " by Carol M. Highsmith, Library of Congress, no known restrictions.",
      },
    ],
  });
}
for (const file of [
  "/store-preview/mods/wordcraft-check-acronyms.mp4",
  "/store-preview/mods/wordcraft-check-acronyms-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "WordCraft 0.21.0",
    href: "https://github.com/storytold/wordcraft",
    suffix:
      " (MIT) with the Check acronyms mod, using the built-in Studio handbook sample plus two made-up sentences. The Find repeats mod’s button is also visible. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/effectcraft-find-gaps.mp4",
  "/store-preview/mods/effectcraft-find-gaps-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "EffectCraft 0.26.0",
    href: "https://github.com/storytold/effectcraft",
    suffix:
      " (MIT or Apache-2.0) with the Find gaps mod, using the built-in EffectCraft Intro sample. We soloed one layer first to make the gaps. The Find busy frames mod is briefly visible in the menu. We trimmed static pauses.",
  });
}
for (const file of [
  "/store-preview/mods/designcraft-size-cover.mp4",
  "/store-preview/mods/designcraft-size-cover-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "DesignCraft 0.22.0",
    href: "https://github.com/storytold/designcraft",
    suffix:
      " (open source) with the Size cover mod, using the built-in Quarterly Spring Issue sample. The Weigh copies mod is briefly visible in the menu. We trimmed static pauses.",
  });
}
for (const file of [
  "/store-preview/mods/designcraft-weigh-copies.mp4",
  "/store-preview/mods/designcraft-weigh-copies-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "DesignCraft 0.22.0",
    href: "https://github.com/storytold/designcraft",
    suffix:
      " (open source) with the Weigh copies mod, using the built-in Quarterly Spring Issue sample. The Size cover mod is briefly visible in the menu. We trimmed static pauses.",
  });
}
for (const file of [
  "/store-preview/mods/filmcraft-copy-chapters.mp4",
  "/store-preview/mods/filmcraft-copy-chapters-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "FilmCraft",
    href: "https://github.com/storytold/filmcraft",
    suffix:
      " (MIT or Apache-2.0, web build) with the Copy chapters mod, using the built-in Demo Project with three markers. We trimmed static pauses.",
  });
}
for (const file of [
  "/store-preview/mods/hyperframes-copy-chapters.mp4",
  "/store-preview/mods/hyperframes-copy-chapters-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "HyperFrames Studio",
    href: "https://github.com/heygen-com/hyperframes",
    suffix:
      " (open source web build) with the Copy chapters mod, using a made-up Harbor Route scene. We trimmed static pauses.",
  });
}
for (const file of [
  "/store-preview/mods/hyperframes-linked-narration.mp4",
  "/store-preview/mods/hyperframes-linked-narration-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "HyperFrames Studio",
    href: "https://github.com/heygen-com/hyperframes",
    suffix:
      " (open source web build) with the Linked narration mod, using a made-up Harbor Route scene. We trimmed static pauses.",
  });
}
for (const file of [
  "/store-preview/mods/mailcraft-check-audience.mp4",
  "/store-preview/mods/mailcraft-check-audience-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "MailCraft 0.17.1",
    href: "https://github.com/UCSLabs/mailcraft",
    suffix:
      " (open source web build) with the Check audience mod, using the built-in demo mailbox and two made-up addresses. Nothing was sent. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/solidcraft-check-bed-fit.mp4",
  "/store-preview/mods/solidcraft-check-bed-fit-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "SolidCraft 0.62.0",
    href: "https://github.com/tangency-labs/solidcraft",
    suffix:
      " (open source) with the Check bed fit mod, using the built-in Sample Plate. The Compare blanks mod’s button is also visible. We trimmed static pauses.",
  });
}
for (const file of [
  "/store-preview/mods/solidcraft-compare-blanks.mp4",
  "/store-preview/mods/solidcraft-compare-blanks-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "SolidCraft 0.62.0",
    href: "https://github.com/tangency-labs/solidcraft",
    suffix:
      " (open source) with the Compare blanks mod, using the built-in Sample Plate. The Check bed fit mod’s button is also visible. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/pdfcraft-split-spreads.mp4",
  "/store-preview/mods/pdfcraft-split-spreads-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "PdfCraft",
    href: "https://github.com/storytold/pdfcraft",
    suffix:
      " (open source web build) with the Split spreads mod, using a made-up PDF. We trimmed static pauses.",
  });
}
for (const file of [
  "/store-preview/mods/mermaid-number-edges.mp4",
  "/store-preview/mods/mermaid-number-edges-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Mermaid Live Editor",
    href: "https://github.com/mermaid-js/mermaid-live-editor",
    suffix:
      " (Mermaid 13.0.0, MIT) with the Number edges mod, using a made-up flowchart. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/mermaid-rename-node.mp4",
  "/store-preview/mods/mermaid-rename-node-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Mermaid Live Editor",
    href: "https://github.com/mermaid-js/mermaid-live-editor",
    suffix:
      " (Mermaid 13.0.0, MIT) with the Preview rename mod, using a made-up flowchart. We added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/stackedit-check-anchors.mp4",
  "/store-preview/mods/stackedit-check-anchors-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "StackEdit",
    href: "https://github.com/benweet/stackedit",
    suffix:
      " (Apache-2.0, web build) with the Check anchors mod, using a made-up note. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/stackedit-paste-table.mp4",
  "/store-preview/mods/stackedit-paste-table-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "StackEdit",
    href: "https://github.com/benweet/stackedit",
    suffix:
      " (Apache-2.0, web build) with the Paste table mod, using a made-up note. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/apps/designcraft-clip.mp4",
  "/store-preview/apps/designcraft-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "DesignCraft",
    href: "https://github.com/storytold/designcraft",
    suffix:
      " (open source web build), showing its built-in Quarterly Spring Issue sample. We trimmed static pauses, sped it up and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/pdfcraft-interleave-scans.mp4",
  "/store-preview/mods/pdfcraft-interleave-scans-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "PdfCraft",
    href: "https://github.com/storytold/pdfcraft",
    suffix:
      " (open source web build) with the Interleave scans mod, using made-up PDFs. We trimmed static pauses and sped it up.",
  });
}
for (const file of [
  "/store-preview/mods/opendesign-check-tap-targets.mp4",
  "/store-preview/mods/opendesign-check-tap-targets-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "OpenDesign 0.27.4",
    href: "https://github.com/nexu-io/open-design",
    suffix:
      " (Apache-2.0) with the Check tap targets mod, using a made-up Harbor Ferries page. We trimmed static pauses, doubled the speed and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/openslide-print-handouts.mp4",
  "/store-preview/mods/openslide-print-handouts-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "OpenSlide 2.6.0",
    href: "https://github.com/open-slide/open-slide",
    suffix:
      " (MIT) with the Print handouts mod, using the built-in Product Launch Brief deck. The print preview is shown directly, without the browser’s print window. We trimmed static pauses, tripled the speed and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/excalidraw-slides.mp4",
  "/store-preview/mods/excalidraw-slides-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Excalidraw",
    href: "https://github.com/excalidraw/excalidraw",
    suffix:
      " (MIT) with the Present frames mod, using a made-up Harbor board with three frames. We trimmed static pauses, sped it up and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/code-server-route-comments.mp4",
  "/store-preview/mods/code-server-route-comments-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "code-server 4.151.0",
    href: "https://github.com/coder/code-server",
    suffix:
      " (MIT) with the Route comments mod, using a made-up TypeScript file. The suggested edit is a sample sent by a stand-in on the same computer, not a live AI answer, so the clip says nothing about how fast an AI answers. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/jsoncrack-create-patch.mp4",
  "/store-preview/mods/jsoncrack-create-patch-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "JSON Crack",
    href: "https://github.com/AykutSarac/jsoncrack.com",
    suffix:
      " (Apache-2.0) with the Create patch mod, using made-up Harbor sailings. We added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/jsoncrack-find-outliers.mp4",
  "/store-preview/mods/jsoncrack-find-outliers-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "JSON Crack",
    href: "https://github.com/AykutSarac/jsoncrack.com",
    suffix:
      " (Apache-2.0) with the Find outliers mod, using made-up Harbor sailings. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/gridcraft-compare-sheets.mp4",
  "/store-preview/mods/gridcraft-compare-sheets-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "GridCraft 0.20.0",
    href: "https://github.com/storytold/gridcraft",
    suffix:
      " (MIT or Apache-2.0) with the Compare sheets mod, using a made-up workbook with two sheets. We trimmed static pauses, sped it up and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/materialcraft-find-dead-ends.mp4",
  "/store-preview/mods/materialcraft-find-dead-ends-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "MaterialCraft 0.5.0",
    href: "https://github.com/storytold/materialcraft",
    suffix:
      " (MIT or Apache-2.0) with the Find dead ends mod, using the built-in Atomic sample. The Trace impact mod is also listed in the Tools menu. We trimmed static pauses, sped it up and added the pointer.",
  });
}
for (const file of [
  "/store-preview/apps/opendaw-clip.mp4",
  "/store-preview/apps/opendaw-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "openDAW Studio",
    href: "https://github.com/andremichelle/openDAW",
    suffix:
      " (AGPL-3.0-or-later, web build), playing a made-up hi-hat pattern of eight notes. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/opendaw-select-alternates.mp4",
  "/store-preview/mods/opendaw-select-alternates-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "openDAW Studio",
    href: "https://github.com/andremichelle/openDAW",
    suffix:
      " (AGPL-3.0-or-later, web build) with the Select alternates mod, using a made-up hi-hat pattern of eight notes. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/apps/plannotator-clip.mp4",
  "/store-preview/apps/plannotator-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Plannotator 0.29.29",
    href: "https://github.com/backnotprop/plannotator",
    suffix:
      " (MIT or Apache-2.0), with a made-up ferry rollout plan. Nothing was sent. We added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/drawdb-copy-join.mp4",
  "/store-preview/mods/drawdb-copy-join-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "drawDB",
    href: "https://github.com/drawdb-io/drawdb",
    suffix:
      " (AGPL-3.0) with the Copy join mod, using a made-up ferry bookings database with five tables. The Find unindexed keys mod’s button is also visible. We added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/pdfcraft-compare-ocr.mp4",
  "/store-preview/mods/pdfcraft-compare-ocr-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "PdfCraft",
    href: "https://github.com/storytold/pdfcraft",
    suffix:
      " (open source web build) with the Compare scanned text mod, using a made-up two-page scan and text recognition that runs on the computer. We trimmed static pauses, sped it up and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/figcraft-compare-gaps.mp4",
  "/store-preview/mods/figcraft-compare-gaps-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "FigCraft",
    href: "https://github.com/storytold/figcraft",
    suffix:
      " (MIT or Apache-2.0, web build) with the Compare gaps mod, using a made-up row of four squares. We added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/figcraft-export-presets.mp4",
  "/store-preview/mods/figcraft-export-presets-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "FigCraft",
    href: "https://github.com/storytold/figcraft",
    suffix:
      " (MIT or Apache-2.0, web build) with the Export presets mod, using a made-up rectangle. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/figcraft-merge-shades.mp4",
  "/store-preview/mods/figcraft-merge-shades-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "FigCraft",
    href: "https://github.com/storytold/figcraft",
    suffix:
      " (MIT or Apache-2.0, web build) with the Merge shades mod, using three made-up blue rectangles. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/figcraft-swatch-pinning.mp4",
  "/store-preview/mods/figcraft-swatch-pinning-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "FigCraft",
    href: "https://github.com/storytold/figcraft",
    suffix:
      " (MIT or Apache-2.0, web build) with the Pinned Swatches mod, using a made-up rectangle. We added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/gridcraft-unpivot-columns.mp4",
  "/store-preview/mods/gridcraft-unpivot-columns-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "GridCraft 0.20.0",
    href: "https://github.com/storytold/gridcraft",
    suffix:
      " (MIT or Apache-2.0) with the Unpivot columns mod, using a made-up table. We trimmed static pauses, sped it up and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/drawdb-find-unindexed-keys.mp4",
  "/store-preview/mods/drawdb-find-unindexed-keys-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "drawDB",
    href: "https://github.com/drawdb-io/drawdb",
    suffix:
      " (AGPL-3.0) with the Find unindexed keys mod, using a made-up ferry bookings database with five tables. The Copy join mod’s button is also visible. We added the pointer.",
  });
}
for (const file of [
  "/store-preview/apps/opencut-clip.mp4",
  "/store-preview/apps/opencut-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "OpenCut Classic",
    href: "https://github.com/OpenCut-app/OpenCut",
    suffix:
      " (MIT, the version before its rewrite), running on a local development server with made-up color cards. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/opendesign-comments.mp4",
  "/store-preview/mods/opendesign-comments-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "OpenDesign 0.27.4",
    href: "https://github.com/nexu-io/open-design",
    suffix:
      " (Apache-2.0) with the Design feedback mod, using a made-up Harbor Ferries page. The comment was deleted and the preview reloaded to reset the count. No AI was called. We trimmed static pauses, sped it up and added the pointer.",
  });
}
for (const file of [
  "/store-preview/apps/affine-clip.mp4",
  "/store-preview/apps/affine-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "AFFiNE",
    href: "https://github.com/toeverything/AFFiNE",
    suffix:
      " (MIT core, web app run from its source code at revision b809da93, not a numbered release), with a made-up Harbor Ferry Ops workspace. We trimmed static pauses and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/univer-match-names.mp4",
  "/store-preview/mods/univer-match-names-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Univer Sheets 1.6.3",
    href: "https://github.com/dream-num/univer",
    suffix:
      " (Apache-2.0) with the Match names mod, using a made-up guest list. The Formula ideas button and right-click items from other mods are also visible. We trimmed static pauses, sped it up and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/super-productivity-quick-capture.mp4",
  "/store-preview/mods/super-productivity-quick-capture-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Super Productivity 20.3.2",
    href: "https://github.com/super-productivity/super-productivity",
    suffix:
      " (MIT) with the Quick capture mod, using made-up tasks. We trimmed static pauses, sped it up and added the pointer.",
  });
}
for (const file of [
  "/store-preview/apps/materialcraft-clip.mp4",
  "/store-preview/apps/materialcraft-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "MaterialCraft 0.5.0",
    href: "https://github.com/storytold/materialcraft",
    suffix:
      " (MIT or Apache-2.0, web edition), showing its built-in Atomic sample. We trimmed static pauses, sped it up and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/super-productivity-freshstart.mp4",
  "/store-preview/mods/super-productivity-freshstart-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Super Productivity 20.3.2",
    href: "https://github.com/super-productivity/super-productivity",
    suffix:
      " (MIT) with the Reschedule overdue tasks mod, using made-up tasks dated the day before. We trimmed static pauses, sped it up and added the pointer.",
  });
}
for (const file of [
  "/store-preview/apps/mermaid-clip.mp4",
  "/store-preview/apps/mermaid-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Mermaid Live Editor 13.0.0",
    href: "https://github.com/mermaid-js/mermaid-live-editor",
    suffix:
      " (MIT), with a made-up support-ticket flowchart. We added the pointer.",
  });
}
for (const file of [
  "/store-preview/apps/storybook-clip.mp4",
  "/store-preview/apps/storybook-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Storybook 11.1.0",
    href: "https://github.com/storybookjs/storybook",
    suffix:
      " (MIT), with a made-up PromoCard component. We sped it up slightly and added the pointer.",
  });
}
for (const file of [
  "/store-preview/apps/marimo-clip.mp4",
  "/store-preview/apps/marimo-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "marimo 0.26.1",
    href: "https://github.com/marimo-team/marimo",
    suffix:
      " (Apache-2.0) in read-only app mode, with a made-up balcony garden notebook. We sped it up slightly and added the pointer.",
  });
}
for (const file of [
  "/store-preview/apps/pixelorama-clip.mp4",
  "/store-preview/apps/pixelorama-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Pixelorama 1.2.5",
    href: "https://github.com/Orama-Interactive/Pixelorama",
    suffix:
      " (MIT), drawing on a blank 64 × 64 canvas with horizontal symmetry turned on.",
  });
}
for (const file of [
  "/store-preview/apps/cadcraft-clip.mp4",
  "/store-preview/apps/cadcraft-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "CADCraft 0.21.0",
    href: "https://github.com/storytold/cadcraft",
    suffix:
      " (MIT or Apache-2.0, web edition), with a made-up drawing of three circles. We trimmed static pauses, sped it up and added the pointer.",
  });
}
for (const file of [
  "/store-preview/apps/dbeaver-clip.mp4",
  "/store-preview/apps/dbeaver-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "DBeaver Community 26.3.1",
    href: "https://github.com/dbeaver/dbeaver",
    suffix:
      " (Apache-2.0) on a Mac, with a made-up ferry table. We trimmed static pauses and sped it up.",
  });
}
for (const file of [
  "/store-preview/mods/zed-compare-syntax.mp4",
  "/store-preview/mods/zed-compare-syntax-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Zed 1.33.0",
    href: "https://github.com/zed-industries/zed",
    suffix:
      " (GPL-3.0-or-later) on a Mac with the Compare syntax mod, using a made-up ferry file. We trimmed static pauses and sped it up.",
  });
}
for (const file of [
  "/store-preview/apps/freecad-clip.mp4",
  "/store-preview/apps/freecad-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "FreeCAD 26.3.0",
    href: "https://github.com/FreeCAD/FreeCAD",
    suffix:
      " (LGPL-2.0-or-later) on a Mac, with a made-up bracket. Shown at real speed.",
  });
}
for (const file of [
  "/store-preview/apps/onlyoffice-clip.mp4",
  "/store-preview/apps/onlyoffice-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "ONLYOFFICE Desktop Editors 10.0.0",
    href: "https://github.com/ONLYOFFICE/DesktopEditors",
    suffix:
      " (AGPL-3.0 with added notice terms) on a Mac, with a made-up ferry schedule. Shown at real speed.",
  });
}
for (const file of [
  "/store-preview/apps/appflowy-clip.mp4",
  "/store-preview/apps/appflowy-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "AppFlowy 0.15.3",
    href: "https://github.com/AppFlowy-IO/AppFlowy",
    suffix:
      " (AGPL-3.0) on a Mac without an account, with a made-up checklist. Shown at real speed.",
  });
}
for (const file of [
  "/store-preview/apps/effectcraft-clip.mp4",
  "/store-preview/apps/effectcraft-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "EffectCraft 0.26.0",
    href: "https://github.com/storytold/effectcraft",
    suffix:
      " (MIT or Apache-2.0) web edition scrubbing the built-in EffectCraft Intro composition. We captured it frame by frame, sped it up and added the pointer. Copyright (c) 2026 ArtCraft Team and the EffectCraft contributors.",
  });
}
for (const file of [
  "/store-preview/mods/syncthing-sync-help.mp4",
  "/store-preview/mods/syncthing-sync-help-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "Syncthing 2.2.0",
    href: "https://github.com/syncthing/syncthing",
    suffix:
      " (MPL-2.0) with the Copy a sync report mod, using a made-up device and folder. We slowed the app’s animations while recording and added the pointer.",
  });
}
for (const file of [
  "/store-preview/mods/photocraft-smooth-brush.mp4",
  "/store-preview/mods/photocraft-smooth-brush-result.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "PhotoCraft",
    href: "https://github.com/storytold/photocraft",
    suffix:
      " (MIT or Apache-2.0, revision 3d66f4ef) with the Smooth brush mod on a made-up sample image. We trimmed static pauses, sped it up and added the pointer.",
  });
}

for (const file of [
  "/store-preview/guides/gridcraft/pivot-gridcraft-clip.mp4",
  "/store-preview/guides/gridcraft/pivot-gridcraft-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "GridCraft 0.20.0",
    href: "https://github.com/storytold/gridcraft",
    suffix:
      " (MIT or Apache-2.0) web edition moving Month between Rows and Columns in an invented PivotTable. We captured it frame by frame, sped it up and added the pointer.",
  });
}

for (const file of [
  "/store-preview/guides/audition/soundcraft-mixer-clip.mp4",
  "/store-preview/guides/audition/soundcraft-mixer-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "SoundCraft 0.21.0",
    href: "https://github.com/storytold/soundcraft",
    suffix:
      " (MIT or Apache-2.0) web edition lowering the Master Maximizer threshold on an invented mixer track. We captured it frame by frame, sped it up and added the pointer.",
  });
}

for (const file of [
  "/store-preview/guides/illustrator/campground-selection-svgedit-clip.mp4",
  "/store-preview/guides/illustrator/campground-selection-svgedit-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "SVG-Edit 7.5.0",
    href: "https://github.com/SVG-Edit/svgedit",
    suffix:
      " (MIT) web edition dragging the front tent beside the lake in an invented campsite scene. We captured it frame by frame and sped it up.",
  });
}

for (const file of [
  "/store-preview/guides/gridcraft/formula-gridcraft-clip.mp4",
  "/store-preview/guides/gridcraft/formula-gridcraft-clip.webp",
]) {
  credits.set(file, {
    prefix: "Recorded in ",
    maker: "GridCraft 0.20.0",
    href: "https://github.com/storytold/gridcraft",
    suffix:
      " (MIT or Apache-2.0) web edition looking up a price with an XLOOKUP formula in an invented equipment catalog. We captured it frame by frame, sped it up and added the pointer.",
  });
}

/** A credit filed for one `?v=` version wins over the one for the file. */
export const pictureCredit = (src: string) =>
  credits.get(src) ?? credits.get(src.replace(/\?.*$/, ""));

/** Whether a clip's license asks for a credit. Public domain and our own work don't. */
export function needsCredit(src: string) {
  const credit = pictureCredit(src);
  if (!credit) return false;
  return [credit, ...(credit.more ?? [])].some(
    ({ prefix, maker, suffix = "" }) =>
      /\b(MIT|Apache|BSD|A?GPL|MPL|CC BY)\b/.test(prefix + maker + suffix),
  );
}
