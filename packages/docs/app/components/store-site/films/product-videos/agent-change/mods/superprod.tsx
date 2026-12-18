import { EASE_OUT } from "../../../kit/Scene";
import { modClip } from "../modframe";
import type { ModSpec } from "../modframe";
import { SuperProd } from "../superprod";
import { recent, hlFor, stay, ROWS } from "./shared";

const MOD_SUPERPROD_SPEC: ModSpec = {
  slug: "mod-superprod",
  version: "v3",
  app: { id: "super-productivity", name: "Super Productivity" },
  recent: recent("super-productivity", "Super Productivity"),
  mods: ROWS["super-productivity"],
  pick: 2,
  frame: [712, 196, 1.9],
  App: ({ t, T, r }) => {
    const secs = Math.max(0, t / 30 - (T.change + 0.5));
    return (
      <SuperProd
        chip={0}
        hl={0}
        sort={stay}
        timer={r(T.change, 280, EASE_OUT)}
        secs={secs}
        thl={hlFor(r, T.change)}
      />
    );
  },
};
export const MOD_SUPERPROD_PADDED = modClip(
  { ...MOD_SUPERPROD_SPEC, version: "v4" },
  true,
);
