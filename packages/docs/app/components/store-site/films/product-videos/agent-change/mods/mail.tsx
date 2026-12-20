import { EASE_OUT } from "../../../kit/Scene";
import { Mail } from "../mail";
import { modClip } from "../modframe";
import type { ModSpec } from "../modframe";
import { recent, noop, ROWS } from "./shared";

const MOD_MAIL_SPEC: ModSpec = {
  slug: "mod-mail",
  version: "v3",
  app: { id: "mail", name: "Agent-Native Mail" },
  recent: recent("mail", "Agent-Native Mail"),
  mods: ROWS.mail,
  pick: 2,
  frame: [712, 200, 1.9],
  App: ({ T, r }) => (
    <Mail
      tab={0}
      hl={0}
      fold={noop}
      av={(i) => r(T.change + i * 0.035, 320, EASE_OUT)}
    />
  ),
};
export const MOD_MAIL_PADDED = modClip(
  { ...MOD_MAIL_SPEC, version: "v4" },
  true,
);
