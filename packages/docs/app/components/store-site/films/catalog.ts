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
};
