import { EASE_IN_OUT, EASE_OUT } from "../../../kit/Scene";
import { Panel, Week } from "../calendar";
import { modClip, MT } from "../modframe";
import type { ModSpec } from "../modframe";
import { recent, hlFor, ROWS } from "./shared";

const MOD_CALENDAR_SPEC: ModSpec = {
  slug: "mod-calendar",
  version: "v4",
  app: { id: "calendar", name: "Agent-Native Calendar" },
  recent: recent("calendar", "Agent-Native Calendar"),
  mods: ROWS.calendar,
  pick: [1, 2],
  frame: [712, 196, 1.9],
  end: MT.end + 0.6,
  App: ({ T, r }) => (
    <div style={{ position: "absolute", inset: 0, background: "#111112" }}>
      <Week
        wk={0}
        sw={0}
        hl={0}
        tz={r(T.change, 420, EASE_IN_OUT)}
        thl={hlFor(r, T.change)}
        legend={r(T.change + 0.7, 260)}
        lhl={hlFor(r, T.change + 0.7)}
        cp={(i) => r(T.change + 0.9 + i * 0.03, 420, EASE_OUT)}
      />
      <Panel />
    </div>
  ),
};
export const MOD_CALENDAR_PADDED = modClip(
  { ...MOD_CALENDAR_SPEC, version: "v5" },
  true,
);
