import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Input, InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import { Cross2Icon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { forwardRef } from "react";

// The search row under a left-panel header. Layers and Tokens both open it from
// a header search button, so the field itself is shared.
export const LeftPanelSearchField = forwardRef<
  HTMLInputElement,
  {
    value: string;
    placeholder: string;
    /** Names the clear button; without it the field has none. */
    clearLabel?: string;
    onValueChange: (value: string) => void;
    onEscapeWhenEmpty: () => void;
  }
>(function LeftPanelSearchField(
  { value, placeholder, clearLabel, onValueChange, onEscapeWhenEmpty },
  ref,
) {
  const hasValue = Boolean(value);
  return (
    <div className="shrink-0 p-1.5">
      <Input
        ref={ref}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          if (hasValue) onValueChange("");
          else onEscapeWhenEmpty();
        }}
        placeholder={placeholder}
        aria-label={placeholder}
      >
        <InputSlot side="left">
          <MagnifyingGlassIcon aria-hidden="true" />
        </InputSlot>
        {clearLabel && hasValue ? (
          <InputSlot side="right">
            <IconButton
              type="button"
              variant="ghost"
              size="sm"
              aria-label={clearLabel}
              title={clearLabel}
              onClick={() => {
                onValueChange("");
                onEscapeWhenEmpty();
              }}
              color="gray"
            >
              <Cross2Icon />
            </IconButton>
          </InputSlot>
        ) : null}
      </Input>
    </div>
  );
});
