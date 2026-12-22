import * as React from "react";

import { Badge } from "./badge.js";

export interface TokenChipProps {
  children: React.ReactNode;
  title?: string | undefined;
}

/**
 * Marks a field's value as bound to a design token. Fields show it in place of
 * the value's text, at the text's own line height and position.
 *
 * @import import { TokenChip } from "@agent-native/toolkit/ui/base-ui/token-chip";
 */
export function TokenChip({ children, title }: TokenChipProps) {
  return (
    <Badge
      variant="surface"
      color="gray"
      className="property-token-badge"
      title={title}
    >
      <span>{children}</span>
    </Badge>
  );
}
