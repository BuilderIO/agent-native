import {
  IconPalette,
  IconRulerMeasure,
  IconTypography,
} from "@tabler/icons-react";

import { GENTLE } from "../../../kit/Scene";
import { modClip, type ModSpec } from "../modframe";
import { OpenPencil, pencilApp } from "../openpencil";
import { hlFor, recent } from "./shared";

const spec: ModSpec = {
  slug: "mod-openpencil",
  version: "v2",
  app: pencilApp,
  recent: recent(pencilApp.id, pencilApp.name),
  mods: [
    {
      name: "Remap fonts",
      summary: "Replace a typeface and map its weights across the page.",
      Icon: IconTypography,
      by: "Agent-Native",
    },
    {
      name: "Compare gaps",
      summary: "Spot uneven spacing between selected frames.",
      Icon: IconRulerMeasure,
      by: "Oren S.",
      color: "#a8d7bf",
    },
    {
      name: "Merge shades",
      summary: "Unify similar fills and strokes in a selection.",
      Icon: IconPalette,
      by: "Zola R.",
      color: "#f1be9b",
    },
  ],
  pick: 0,
  frame: [749, 183, 1.67],
  end: 9.1,
  App: ({ T, r }) => {
    const click = T.change + 1.85;
    return (
      <OpenPencil
        remap={r(T.change) * (1 - r(click + 0.09, 270))}
        highlight={hlFor(r, T.change)}
        cursor={r(click - 0.76, 660, GENTLE)}
        apply={r(click - 0.09, 90) - r(click, 160)}
        serif={r(click + 0.08) > 0}
      />
    );
  },
};
export const MOD_OPENPENCIL_PADDED = modClip(spec, true);
