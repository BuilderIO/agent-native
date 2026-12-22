# Keep a popup inside an embedded theme

A portal can leave the part of the document that supplies your theme. Put its mount point inside the themed subtree and outside any scrolling region that could clip the popup.

```tsx
import { OverlayScope } from "@agent-native/design-system-react/overlay-scope";
import {
  Popover,
  PopoverPopup,
  PopoverTitle,
  PopoverTrigger,
} from "@agent-native/design-system-react/popover";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useRef } from "react";

export function DarkEditor() {
  const mount = useRef<HTMLDivElement>(null);
  return (
    <ThemeProvider appearance="dark">
      <div ref={mount} />
      <OverlayScope container={mount}>
        <Popover>
          <PopoverTrigger>Details</PopoverTrigger>
          <PopoverPopup>
            <PopoverTitle>Selection</PopoverTitle>
            One shape selected
          </PopoverPopup>
        </Popover>
      </OverlayScope>
    </ThemeProvider>
  );
}
```

Open Details on a light page. The popup should retain the editor's dark appearance. Press Escape and check that focus returns to Details. An explicit container supplied to a popup overrides the surrounding scope.
