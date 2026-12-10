import { IconArrowLeft, IconSearch } from "@tabler/icons-react";
import { forwardRef, type ComponentPropsWithoutRef } from "react";

import { IconButton } from "../ui/base-ui/button.js";
import { Input, InputSlot } from "../ui/base-ui/input.js";
import { useComposerRuntimeAdapters } from "./runtime-adapters.js";

export interface ComposerContextSearchInputProps extends Omit<
  ComponentPropsWithoutRef<typeof Input>,
  "children"
> {
  onBack?: () => void;
}

export const ComposerContextSearchInput = forwardRef<
  HTMLInputElement,
  ComposerContextSearchInputProps
>(({ onBack, ...props }, ref) => {
  const t = useComposerRuntimeAdapters().translate!;
  return (
    <Input {...props} ref={ref} type="search" size="sm" variant="soft">
      <InputSlot side="left">
        {onBack ? (
          <IconButton
            type="button"
            variant="ghost"
            size="sm"
            className="shrink-0"
            aria-label={t("agentChat.composer.contextBack", {
              defaultValue: "Back",
            })}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ")
                event.stopPropagation();
            }}
            onClick={onBack}
          >
            <IconArrowLeft />
          </IconButton>
        ) : (
          <IconSearch aria-hidden />
        )}
      </InputSlot>
    </Input>
  );
});
ComposerContextSearchInput.displayName = "ComposerContextSearchInput";
