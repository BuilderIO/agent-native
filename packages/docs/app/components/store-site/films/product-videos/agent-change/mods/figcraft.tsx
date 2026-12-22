import { EASE_OUT } from "../../../kit/Scene";
import { FigCraft } from "../figcraft";
import { modClip } from "../modframe";
import type { ModSpec } from "../modframe";
import { recent, hlFor, noop, ROWS } from "./shared";

const MOD_FIGCRAFT_SPEC: ModSpec = {
  slug: "mod-figcraft",
  version: "v2",
  app: { id: "figcraft", name: "FigCraft" },
  recent: recent("figcraft", "FigCraft"),
  mods: ROWS.figcraft,
  pick: 0,
  frame: [712, 218, 1.9],
  App: ({ T, r }) => (
    <FigCraft
      lab={noop}
      hl={0}
      gpanel={r(T.change, 260)}
      ghl={hlFor(r, T.change)}
      guides={(i) => r(T.change + 0.25 + i * 0.07, 450, EASE_OUT)}
    />
  ),
};
export const MOD_FIGCRAFT_PADDED = modClip(
  { ...MOD_FIGCRAFT_SPEC, version: "v3" },
  true,
);
