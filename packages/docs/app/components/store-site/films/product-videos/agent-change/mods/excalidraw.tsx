import { EASE_IN_OUT } from "../../../kit/Scene";
import { Excalidraw } from "../excalidraw";
import { modClip } from "../modframe";
import type { ModSpec } from "../modframe";
import { recent, hlFor, ROWS } from "./shared";

const MOD_EXCALIDRAW_SPEC: ModSpec = {
  slug: "mod-excalidraw",
  version: "v4",
  app: { id: "excalidraw.svg", name: "Excalidraw" },
  recent: recent("excalidraw.svg", "Excalidraw"),
  mods: ROWS.excalidraw,
  pick: 2,
  frame: [712, 262, 1.9],
  App: ({ t, T, r }) => (
    <Excalidraw
      tidyBtn={0}
      hl={0}
      tidy={[1, 1, 1, 1, 1]}
      press={1}
      motion={{
        chip: r(T.change, 260),
        hl: hlFor(r, T.change),
        draw: r(T.change + 0.15, 600, EASE_IN_OUT),
        at: t / 30 - (T.change + 0.8),
      }}
    />
  ),
};
export const MOD_EXCALIDRAW_PADDED = modClip(
  { ...MOD_EXCALIDRAW_SPEC, version: "v5" },
  true,
);
