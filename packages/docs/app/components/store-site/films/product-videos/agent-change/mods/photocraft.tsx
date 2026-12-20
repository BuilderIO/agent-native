import { EASE_IN_OUT, EASE_OUT } from "../../../kit/Scene";
import { modClip } from "../modframe";
import type { ModSpec } from "../modframe";
import { PhotoCraft } from "../photocraft";
import { hlFor, recent, ROWS } from "./shared";

const MOD_PHOTOCRAFT_SPEC: ModSpec = {
  slug: "mod-photocraft",
  version: "v1",
  app: { id: "photocraft", name: "PhotoCraft" },
  recent: recent("photocraft", "PhotoCraft"),
  mods: ROWS.photocraft,
  pick: 0,
  frame: [712, 232, 1.88],
  end: 8.8,
  App: ({ T, r }) => {
    const wipe = r(T.change, 320, EASE_OUT);
    const sweepRight = r(T.change + 0.35, 950, EASE_IN_OUT);
    const sweepBack = r(T.change + 1.5, 900, EASE_IN_OUT);
    const wipePos = 0.24 + 0.46 * sweepRight - 0.24 * sweepBack;
    return (
      <PhotoCraft wipe={wipe} wipePos={wipePos} wipeHl={hlFor(r, T.change)} />
    );
  },
};

export const MOD_PHOTOCRAFT_PADDED = modClip(
  { ...MOD_PHOTOCRAFT_SPEC, version: "v2" },
  true,
);
