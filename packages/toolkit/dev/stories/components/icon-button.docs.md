Use an IconButton for compact actions such as adding a document to favorites. Keep the name stable as the icon changes and use `aria-pressed` to communicate whether the document is starred.

The accessible name describes the action and, when needed, its target. A tooltip can explain an unfamiliar icon to a sighted reader. Loading and disabled states keep the action unavailable to both pointer and keyboard users.

```tsx
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { IconStar, IconStarFilled } from "@tabler/icons-react";
import { useState } from "react";

export function FavoriteButton() {
  const [starred, setStarred] = useState(false);
  const Icon = starred ? IconStarFilled : IconStar;

  return (
    <IconButton
      aria-label="Star"
      aria-pressed={starred}
      onClick={() => setStarred(!starred)}
    >
      <Icon aria-hidden />
    </IconButton>
  );
}
```

[Radix Themes design reference](https://www.radix-ui.com/themes/docs/components/icon-button)
