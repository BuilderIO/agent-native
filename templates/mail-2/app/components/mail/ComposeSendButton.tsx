import type { ReactNode } from "react";

import type { ComposeKeycapTooltip } from "../../lib/compose-form-actions";
import { Button } from "../ui/button";
import { ThreadActionKeycapTooltip } from "./ThreadActionKeycapTooltip";

export function ComposeSendButton({
  tooltip,
  disabled,
  children,
}: {
  tooltip: ComposeKeycapTooltip;
  disabled: boolean;
  children: ReactNode;
}) {
  return (
    <ThreadActionKeycapTooltip {...tooltip}>
      <Button
        variant="ghost"
        type="submit"
        disabled={disabled}
        className="mail-compose-send"
        style={{ fontSize: 12, fontWeight: 700, letterSpacing: "normal" }}
      >
        {children}
      </Button>
    </ThreadActionKeycapTooltip>
  );
}
