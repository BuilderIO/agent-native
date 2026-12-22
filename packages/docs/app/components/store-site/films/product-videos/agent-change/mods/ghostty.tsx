import {
  IconBug,
  IconTerminal2,
  IconArrowsExchange,
} from "@tabler/icons-react";

import { GENTLE } from "../../../kit/Scene";
import { Ghostty } from "../ghostty";
import { modClip, type ModSpec } from "../modframe";
import { hlFor, recent } from "./shared";

const SPEC: ModSpec = {
  slug: "mod-ghostty",
  version: "v2",
  app: { id: "ghostty", name: "Ghostty" },
  recent: recent("ghostty", "Ghostty"),
  mods: [
    {
      name: "Fix errors",
      summary: "Select an error and press ⇧⌘I to ask how to fix it.",
      Icon: IconBug,
      by: "Agent-Native",
    },
    {
      name: "Suggest commands",
      summary: "Press ⌘I to describe the shell command you need.",
      Icon: IconTerminal2,
      by: "Agent-Native",
    },
    {
      name: "Toggle tabs",
      summary: "Jump between your last two terminal tabs.",
      Icon: IconArrowsExchange,
      by: "Agent-Native",
    },
  ],
  pick: 0,
  frame: [712, 421, 1.938],
  end: 8.6,
  App: ({ t, T, r }) => (
    <Ghostty
      t={t}
      highlight={hlFor(r, T.change + 0.55)}
      fix={{
        selection: r(T.change, 470, GENTLE),
        review: r(T.change + 0.66, 270),
        confirm: r(T.change + 1.02, 240),
      }}
    />
  ),
};
export const MOD_GHOSTTY_PADDED = modClip(SPEC, true);
