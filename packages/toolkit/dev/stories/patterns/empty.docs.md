Use `Empty` for a panel that has nothing in it yet. Compose an `EmptyIcon`, an `EmptyTitle`, an `EmptyDescription` and `EmptyActions`. The panel supplies the words and the handlers.

Keep the description to two short lines. Put the primary `Button` first in `EmptyActions` and any secondary outline `Button` after it. Offer only actions that exist.

```tsx
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from "@agent-native/toolkit/ui/base-ui/empty";
import { IconGridDots } from "@tabler/icons-react";

export function EmptyExample({ create }: { create: () => void }) {
  return (
    <Empty>
      <EmptyIcon>
        <IconGridDots />
      </EmptyIcon>
      <EmptyTitle>Tokens</EmptyTitle>
      <EmptyDescription>Create tokens to get started.</EmptyDescription>
      <EmptyActions>
        <Button onClick={create}>Create token</Button>
      </EmptyActions>
    </Empty>
  );
}
```
