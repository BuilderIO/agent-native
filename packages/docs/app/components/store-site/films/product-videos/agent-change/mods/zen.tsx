import { EASE_IN_OUT, EASE_OUT } from "../../../kit/Scene";
import { modClip } from "../modframe";
import type { ModSpec } from "../modframe";
import { ZenBrowser } from "../zen";
import { hlFor, recent, ROWS } from "./shared";

const MOD_ZEN_SPEC: ModSpec = {
  slug: "mod-zen",
  version: "v1",
  app: { id: "zen", name: "Zen Browser" },
  recent: recent("zen", "Zen Browser"),
  mods: ROWS.zen,
  pick: 0,
  frame: [712, 232, 1.88],
  end: 8.6,
  App: ({ T, r }) => {
    const card = r(T.change, 340, EASE_OUT);
    const sweep = r(T.change + 1.15, 680, EASE_IN_OUT);
    return (
      <ZenBrowser
        cleanupCard={card}
        sweep={sweep}
        cleanupHl={hlFor(r, T.change)}
      />
    );
  },
};

export const MOD_ZEN_PADDED = modClip({ ...MOD_ZEN_SPEC, version: "v2" }, true);
