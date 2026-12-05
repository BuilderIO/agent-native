import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { ColorSwatch } from "@agent-native/toolkit/ui/base-ui/color-swatch";
import { useState } from "react";

import { DesignColorPicker } from "./inspector";

/**
 * Edits one color token through the shared picker. The picker previews
 * locally while a gesture runs and saves once, when the gesture ends; the
 * swatch reverts to the saved value when the save settles or fails.
 */
export function TokenColorPicker({
  name,
  value,
  onCommit,
}: {
  name: string;
  value: string;
  onCommit: (value: string) => Promise<void>;
}) {
  const t = useT();
  const [preview, setPreview] = useState<string | null>(null);
  const shown = preview ?? value;

  const commit = (next: string) => {
    setPreview(next);
    onCommit(next)
      .catch((error: unknown) => {
        console.warn(`Could not save token color for ${name}`, error);
      })
      .finally(() => setPreview(null));
  };

  return (
    <DesignColorPicker
      className="flex-none leading-none"
      value={shown}
      side="right"
      supportedPaintTypes={["solid"]}
      onChange={setPreview}
      onChangeComplete={commit}
      onChangeCancel={() => setPreview(null)}
      trigger={
        <IconButton
          variant="ghost"
          color="gray"
          size="sm"
          aria-label={t("designEditor.tokens.editColor", { name })}
        >
          <ColorSwatch size="sm" value={shown} />
        </IconButton>
      }
    />
  );
}
