Use `Empty` for a panel that has nothing in it yet. Compose an `EmptyIcon`, an `EmptyTitle`, an `EmptyDescription` and `EmptyActions`. The panel supplies the words and the handlers.

Keep the description to two short lines. Put the primary `Button` first in `EmptyActions` and any secondary outline `Button` after it. Offer only actions that exist.

```tsx
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from "@agent-native/toolkit/ui/base-ui/empty";

<Empty>
  <EmptyIcon>
    <IconGridDots />
  </EmptyIcon>
  <EmptyTitle>Tokens</EmptyTitle>
  <EmptyDescription>Create tokens to get started.</EmptyDescription>
  <EmptyActions>
    <Button>Create token</Button>
  </EmptyActions>
</Empty>;
```
