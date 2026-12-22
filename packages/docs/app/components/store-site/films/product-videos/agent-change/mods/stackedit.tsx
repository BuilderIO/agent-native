import { EASE_OUT } from "../../../kit/Scene";
import { modClip } from "../modframe";
import type { ModSpec } from "../modframe";
import { StackEdit } from "../stackedit";
import { recent, ROWS } from "./shared";

const MOD_STACKEDIT_SPEC: ModSpec = {
  slug: "mod-stackedit",
  version: "v3",
  app: { id: "stackedit", name: "StackEdit" },
  recent: recent("stackedit", "StackEdit"),
  mods: ROWS.stackedit,
  pick: 1,
  frame: [712, 196, 1.9],
  App: ({ T, r }) => (
    <StackEdit
      f={0}
      btn={0}
      hl={0}
      plain={(i) => r(T.change + i * 0.12, 320, EASE_OUT)}
      tip={r(T.change + 0.65, 260, EASE_OUT)}
    />
  ),
};
export const MOD_STACKEDIT_PADDED = modClip(
  { ...MOD_STACKEDIT_SPEC, version: "v4" },
  true,
);
