import { EASE_IN_OUT, EASE_OUT } from "../../../kit/Scene";
import { modClip } from "../modframe";
import type { ModSpec } from "../modframe";
import { T3 } from "../t3";
import { recent, hlFor, noop, ROWS } from "./shared";

const MOD_T3_SPEC: ModSpec = {
  slug: "mod-t3",
  version: "v3",
  app: { id: "t3", name: "T3 Code" },
  recent: recent("t3", "T3 Code"),
  mods: ROWS.t3,
  pick: 0,
  frame: [712, 196, 1.9],
  App: ({ t, T, r }) => (
    <T3
      t={t}
      sec={0}
      hl={0}
      move={noop}
      inbox={r(T.change, 380, EASE_IN_OUT)}
      ihl={hlFor(r, T.change)}
      flag={(i) => r(T.change + 0.35 + (i === 4 ? 0.07 : 0), 280, EASE_OUT)}
    />
  ),
};
export const MOD_T3_PADDED = modClip({ ...MOD_T3_SPEC, version: "v4" }, true);
