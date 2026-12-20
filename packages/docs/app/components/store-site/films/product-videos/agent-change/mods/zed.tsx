import {
  IconGitCompare,
  IconFolderOpen,
  IconPalette,
} from "@tabler/icons-react";

import { modClip, type ModSpec } from "../modframe";
import { Zed } from "../zed";
import { hlFor, recent } from "./shared";

const SPEC: ModSpec = {
  slug: "mod-zed",
  version: "v2",
  app: { id: "zed", name: "Zed" },
  recent: recent("zed", "Zed"),
  mods: [
    {
      name: "Compare syntax",
      summary: "See code changes without formatting noise.",
      Icon: IconGitCompare,
      by: "Agent-Native",
    },
    {
      name: "Open workspace",
      summary: "Open all the project folders in a VS Code workspace.",
      Icon: IconFolderOpen,
      by: "Agent-Native",
    },
    {
      name: "Cursor mode",
      summary: "Use Cursor themes and familiar shortcuts.",
      Icon: IconPalette,
      by: "Agent-Native",
    },
  ],
  pick: 0,
  frame: [712, 424, 1.938],
  end: 8.6,
  App: ({ T, r }) => (
    <Zed
      dock={r(T.change, 420)}
      diff={r(T.change + 0.55, 360)}
      highlight={hlFor(r, T.change)}
    />
  ),
};
export const MOD_ZED_PADDED = modClip(SPEC, true);
