import { EASE_OUT } from "../../../kit/Scene";
import { ComfyUI } from "../comfyui";
import { modClip } from "../modframe";
import type { ModSpec } from "../modframe";
import { hlFor, recent, ROWS } from "./shared";

const MOD_COMFYUI_SPEC: ModSpec = {
  slug: "mod-comfyui",
  version: "v1",
  app: { id: "comfyui", name: "ComfyUI" },
  recent: recent("comfyui", "ComfyUI"),
  mods: ROWS.comfyui,
  pick: 0,
  frame: [712, 232, 1.88],
  end: 8.6,
  App: ({ t, T, r }) => (
    <ComfyUI
      t={t}
      trace={r(T.change, 420, EASE_OUT)}
      traceHl={hlFor(r, T.change)}
    />
  ),
};

export const MOD_COMFYUI_PADDED = modClip(
  { ...MOD_COMFYUI_SPEC, version: "v2" },
  true,
);
