import type { Video } from "./product-videos/film";

type Loader = () => Promise<Video>;

export const FILMS: Partial<Record<string, Loader>> = {
  "hero-desktop": () =>
    import("./product-videos/hero-desktop/v6").then((m) => m.V8),
  "one-agent": () => import("./product-videos/one-agent/v6").then((m) => m.V9),
  "change-t3": () =>
    import("./product-videos/agent-change/t3").then((m) => m.CHANGE_T3_PADDED),
  "change-excalidraw": () =>
    import("./product-videos/agent-change/excalidraw").then(
      (m) => m.CHANGE_EXCALIDRAW_PADDED,
    ),
  "change-figcraft": () =>
    import("./product-videos/agent-change/figcraft").then(
      (m) => m.CHANGE_FIGCRAFT_PADDED,
    ),
  "change-readest": () =>
    import("./product-videos/agent-change/readest").then(
      (m) => m.CHANGE_READEST_PADDED,
    ),
  "change-calendar": () =>
    import("./product-videos/agent-change/calendar").then(
      (m) => m.CHANGE_CALENDAR_PADDED,
    ),
  "change-super-productivity": () =>
    import("./product-videos/agent-change/superprod").then(
      (m) => m.CHANGE_SUPERPROD_PADDED,
    ),
  "change-mail": () =>
    import("./product-videos/agent-change/mail").then(
      (m) => m.CHANGE_MAIL_PADDED,
    ),
  "change-stackedit": () =>
    import("./product-videos/agent-change/stackedit").then(
      (m) => m.CHANGE_STACKEDIT_PADDED,
    ),
  "change-zen": () =>
    import("./product-videos/agent-change/zen").then(
      (m) => m.CHANGE_ZEN_PADDED,
    ),
  "change-photocraft": () =>
    import("./product-videos/agent-change/photocraft").then(
      (m) => m.CHANGE_PHOTOCRAFT_PADDED,
    ),
  "change-comfyui": () =>
    import("./product-videos/agent-change/comfyui").then(
      (m) => m.CHANGE_COMFYUI_PADDED,
    ),
  "change-zed": () =>
    import("./product-videos/agent-change/zed").then(
      (m) => m.CHANGE_ZED_PADDED,
    ),
  "change-ghostty": () =>
    import("./product-videos/agent-change/ghostty").then(
      (m) => m.CHANGE_GHOSTTY_PADDED,
    ),
  "change-openpencil": () =>
    import("./product-videos/agent-change/openpencil").then(
      (m) => m.CHANGE_OPENPENCIL_PADDED,
    ),
  "change-squoosh": () =>
    import("./product-videos/agent-change/squoosh").then(
      (m) => m.CHANGE_SQUOOSH_PADDED,
    ),
  "mod-t3": () =>
    import("./product-videos/agent-change/mods/t3").then(
      (m) => m.MOD_T3_PADDED,
    ),
  "mod-excalidraw": () =>
    import("./product-videos/agent-change/mods/excalidraw").then(
      (m) => m.MOD_EXCALIDRAW_PADDED,
    ),
  "mod-figcraft": () =>
    import("./product-videos/agent-change/mods/figcraft").then(
      (m) => m.MOD_FIGCRAFT_PADDED,
    ),
  "mod-readest": () =>
    import("./product-videos/agent-change/mods/readest").then(
      (m) => m.MOD_READEST_PADDED,
    ),
  "mod-calendar": () =>
    import("./product-videos/agent-change/mods/calendar").then(
      (m) => m.MOD_CALENDAR_PADDED,
    ),
  "mod-super-productivity": () =>
    import("./product-videos/agent-change/mods/superprod").then(
      (m) => m.MOD_SUPERPROD_PADDED,
    ),
  "mod-mail": () =>
    import("./product-videos/agent-change/mods/mail").then(
      (m) => m.MOD_MAIL_PADDED,
    ),
  "mod-stackedit": () =>
    import("./product-videos/agent-change/mods/stackedit").then(
      (m) => m.MOD_STACKEDIT_PADDED,
    ),
  "mod-zen": () =>
    import("./product-videos/agent-change/mods/zen").then(
      (m) => m.MOD_ZEN_PADDED,
    ),
  "mod-photocraft": () =>
    import("./product-videos/agent-change/mods/photocraft").then(
      (m) => m.MOD_PHOTOCRAFT_PADDED,
    ),
  "mod-comfyui": () =>
    import("./product-videos/agent-change/mods/comfyui").then(
      (m) => m.MOD_COMFYUI_PADDED,
    ),
  "mod-zed": () =>
    import("./product-videos/agent-change/mods/zed").then(
      (m) => m.MOD_ZED_PADDED,
    ),
  "mod-ghostty": () =>
    import("./product-videos/agent-change/mods/ghostty").then(
      (m) => m.MOD_GHOSTTY_PADDED,
    ),
  "mod-openpencil": () =>
    import("./product-videos/agent-change/mods/openpencil").then(
      (m) => m.MOD_OPENPENCIL_PADDED,
    ),
  "mod-squoosh": () =>
    import("./product-videos/agent-change/mods/squoosh").then(
      (m) => m.MOD_SQUOOSH_PADDED,
    ),
};
