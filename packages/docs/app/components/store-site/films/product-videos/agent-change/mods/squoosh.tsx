import {
  IconCrop,
  IconPhotoDown,
  IconAdjustmentsHorizontal,
} from "@tabler/icons-react";

import { GENTLE } from "../../../kit/Scene";
import { modClip, type ModSpec } from "../modframe";
import { Squoosh, squooshApp } from "../squoosh";
import { hlFor, recent } from "./shared";

const spec: ModSpec = {
  slug: "mod-squoosh",
  version: "v2",
  app: squooshApp,
  recent: recent(squooshApp.id, squooshApp.name),
  mods: [
    {
      name: "Crop freely",
      summary: "Crop the photo before comparing both encoders.",
      Icon: IconCrop,
      by: "Agent-Native",
    },
    {
      name: "Limit size",
      summary: "Fit a JPEG under a file size limit.",
      Icon: IconPhotoDown,
      by: "Nella K.",
      color: "#cbb9ef",
    },
    {
      name: "Compression recipes",
      summary: "Choose settings for web images or avatars.",
      Icon: IconAdjustmentsHorizontal,
      by: "Oren S.",
      color: "#a8d7bf",
    },
  ],
  pick: 0,
  frame: [774, 378, 1.6],
  end: 10.35,
  App: ({ T, r }) => {
    const start = T.change + 0.78;
    const apply = start + 2.75;
    const drag = r(start + 1.13, 750, GENTLE);
    const move = r(start + 0.32, 720, GENTLE);
    const confirm = r(apply - 0.73, 640, GENTLE);
    const editing = r(start, 320, GENTLE) * (1 - r(apply + 0.08, 380, GENTLE));
    const press = (at: number) => r(at - 0.08, 80) - r(at, 140);
    return (
      <Squoosh
        cropButton={r(T.change)}
        highlight={hlFor(r, T.change)}
        press={press(start) + press(apply)}
        editing={editing}
        drag={drag}
        applied={r(apply + 0.08, 380, GENTLE)}
        pointer={{
          x: 487 - 431 * move + 182 * drag + 305 * confirm,
          y: 308 + 19 * move + 203 * confirm,
          o: r(T.change + 0.22, 200) * (1 - r(apply + 0.09, 230)),
        }}
      />
    );
  },
};
export const MOD_SQUOOSH_PADDED = modClip(spec, true);
