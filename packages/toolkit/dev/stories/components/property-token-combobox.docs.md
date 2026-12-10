Property Token Combobox binds a numeric property to a named value. It wraps a `PropertyNumber`: the field keeps scrubbing, expressions and the Mixed placeholder, and gains a list of tokens and presets.

ArrowDown or the field's button opens the list. Text that does not look like a number filters it; a number is still an edit. ArrowUp and ArrowDown move through the rows, Enter picks, and Escape closes. While a token is bound, the field shows its name, the list starts with Detach, and Backspace detaches.

Groups come from the host. Give each group a heading or leave it out, and pass presets as ordinary options. Pass a function as `groups` to filter by your own rules; an array is filtered by label and detail. Report the token source through `status` so a load or a failure reads as one instead of an empty list. Set `refocusKey` to a value that changes when a pick has been applied so focus returns to the field.

```tsx
import { PropertyNumber } from "@agent-native/toolkit/ui/base-ui/layout-properties";
import { PropertyTokenCombobox } from "@agent-native/toolkit/ui/base-ui/property-token-combobox";
import { useState } from "react";

export function PropertyTokenComboboxExample() {
  const [value, setValue] = useState(8);
  const [token, setToken] = useState<string>();
  const groups = [
    {
      id: "gaps",
      label: "Spacing",
      options: [8, 12, 16].map((size) => ({
        id: String(size),
        label: size + " px",
        onSelect: () => {
          setValue(size);
          setToken(String(size));
        },
      })),
    },
  ];
  const bound = token
    ? { label: token + " px", detach: () => setToken(undefined) }
    : null;
  return (
    <PropertyTokenCombobox groups={groups} bound={bound} refocusKey={token}>
      {(field) => (
        <PropertyNumber
          bare
          label="Gap"
          value={value}
          expressions={{}}
          textValue={field.textValue}
          onEdit={(edit) => {
            if (edit.phase === "commit") {
              setValue(edit.value);
              setToken(undefined);
            }
          }}
          onKeyDown={field.onKeyDown}
          onDraftChange={field.onDraftChange}
          inputProps={field.inputProps}
          apiRef={field.apiRef}
          suffix={field.suffix}
        />
      )}
    </PropertyTokenCombobox>
  );
}
```

Set `mixed` when the selection differs: nothing is bound, Detach is not listed and Backspace edits text.
