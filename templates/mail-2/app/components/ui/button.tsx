import {
  Button as ToolkitButton,
  type ButtonProps,
} from "@agent-native/toolkit/ui/button";
import { forwardRef } from "react";

import { useMailHouseButton } from "../../house/mail-house";

export * from "@agent-native/toolkit/ui/button";

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (props, ref) => (
    <ToolkitButton
      {...props}
      {...useMailHouseButton(props.variant)}
      ref={ref}
    />
  ),
);
Button.displayName = "Button";
