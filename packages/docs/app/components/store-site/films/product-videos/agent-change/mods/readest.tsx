import { EASE_IN_OUT, EASE_OUT } from "../../../kit/Scene";
import { modClip } from "../modframe";
import type { ModSpec } from "../modframe";
import { Readest } from "../readest";
import { recent, ROWS } from "./shared";

const MOD_READEST_SPEC: ModSpec = {
  slug: "mod-readest",
  version: "v3",
  app: { id: "readest", name: "Readest" },
  recent: recent("readest", "Readest"),
  mods: ROWS.readest,
  pick: 1,
  frame: [712, 215, 1.9],
  App: ({ T, r }) => {
    // the ruler lands on a line, then steps down one line as if the reader moved on
    const step = r(T.change + 1.5, 420, EASE_IN_OUT);
    return (
      <Readest
        btn={0}
        hl={0}
        ruler={r(T.change, 320, EASE_OUT)}
        rulerY={194 + 15.55 * step}
        rhl={0}
      />
    );
  },
};
export const MOD_READEST_PADDED = modClip(
  { ...MOD_READEST_SPEC, version: "v4" },
  true,
);
