A FileCardGrid is a selectable grid of file cards. Each FileCard puts its media edge to edge under the card's rounded corners, with a footer holding the title, a muted subtitle and trailing content such as presence avatars.

A click selects, Cmd/Ctrl-click toggles, Shift-click selects a range, and a double click or Enter opens. Space toggles, the arrow keys move focus through the grid as one tab stop, Cmd/Ctrl+A selects all, and Escape or a click on empty space clears. Wrap each card's trigger in a ContextMenu for per-file actions; right-clicking an unselected card selects it first.

```tsx
import {
  FileCardGrid,
  FileCard,
  FileCardMedia,
  FileCardFooter,
  FileCardText,
  FileCardTitle,
  FileCardSubtitle,
} from "@agent-native/toolkit/ui/base-ui/file-card";
import { useState } from "react";

export function FileCardExample({
  open,
  thumbnail,
}: {
  open: (id: string) => void;
  thumbnail: string;
}) {
  const [selected, setSelected] = useState(new Set<string>());
  return (
    <FileCardGrid
      aria-label="Files"
      selectedIds={selected}
      onSelectedIdsChange={setSelected}
      onOpen={open}
    >
      <FileCard fileId="a">
        <FileCardMedia>
          <img src={thumbnail} alt="" />
        </FileCardMedia>
        <FileCardFooter>
          <FileCardText>
            <FileCardTitle>Landing page</FileCardTitle>
            <FileCardSubtitle>Edited 6 minutes ago</FileCardSubtitle>
          </FileCardText>
        </FileCardFooter>
      </FileCard>
    </FileCardGrid>
  );
}
```
