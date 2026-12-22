Use a FloatingPanel for a bare panel that floats over content, such as a floating toolbar or action bar. It has the raised surface color, the popup corner and shadow, and a step of padding, and nothing else. For grouped content in the page use Card; for content opened from a trigger use Popover.

```tsx
import { FloatingPanel } from "@agent-native/toolkit/ui/base-ui/floating-panel";
import { type ReactNode } from "react";

export function FloatingPanelExample({ tools }: { tools: ReactNode }) {
  return (
    <FloatingPanel
      padding="1"
      style={{ position: "absolute", bottom: "var(--space-4)", left: "50%" }}
    >
      {tools}
    </FloatingPanel>
  );
}
```
