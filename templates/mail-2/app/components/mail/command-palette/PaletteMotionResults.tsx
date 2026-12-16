import { useT } from "@agent-native/core/client/i18n";
import { IconSettings } from "@tabler/icons-react";
import { useState } from "react";

import {
  useActionMutation,
  useActionQuery,
} from "../../../lib/mail-action-hooks";
import { CommandMenu } from "./palette-command-menu";

export function PaletteMotionResults({
  accountEmail,
  sample,
  query,
}: {
  accountEmail: string;
  sample: boolean;
  query: string;
}) {
  const t = useT();
  const [sampleMotion, setSampleMotion] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const settings = useActionQuery(
    "get-mail-motion-settings",
    { accountEmail },
    {
      enabled: !!accountEmail && !sample,
      queryKeyScope: ["mail-motion-settings", accountEmail],
    },
  );
  const update = useActionMutation("update-mail-motion-settings");
  const value = sample
    ? sampleMotion
    : (
          settings.data as
            | { accountEmail: string; reduceMotion: boolean }
            | undefined
        )?.accountEmail.toLowerCase() === accountEmail.trim().toLowerCase()
      ? (settings.data as { reduceMotion: boolean }).reduceMotion
      : undefined;
  const needle = query.trim().toLowerCase();
  const label = t(
    value
      ? "mail.workspace.paletteMotionEnable"
      : "mail.workspace.paletteCandidateInboxZeroDisableAnimatedImages",
  );
  if (
    !needle ||
    value === undefined ||
    ![
      label.toLowerCase(),
      "reduce motion",
      "allow motion",
      "disable motion",
      "enable motion",
    ].some((text) => text.includes(needle) || needle.includes(text))
  )
    return null;
  return (
    <CommandMenu.Group>
      {saveError ? (
        <div role="alert">{t("mail.workspace.paletteMotionSaveFailed")}</div>
      ) : null}
      <CommandMenu.Item
        className="mail-command-result-item mail-palette-result-row mail-palette-selected-thread-action rounded-none"
        value={`${query} ${label}`}
        onSelect={() => {
          if (sample) {
            setSampleMotion(!value);
            return;
          }
          setSaveError(false);
          void update
            .mutateAsync({ accountEmail, reduceMotion: !value })
            .then(() => settings.refetch())
            .catch(() => setSaveError(true));
        }}
      >
        <span className="mail-palette-selected-thread-action-icon">
          <IconSettings aria-hidden="true" size={18} stroke={1.8} />
        </span>
        <span className="mail-palette-selected-thread-action-label">
          {label}
        </span>
      </CommandMenu.Item>
    </CommandMenu.Group>
  );
}
