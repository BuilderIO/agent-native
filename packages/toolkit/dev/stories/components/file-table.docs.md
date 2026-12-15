A FileTable is the list view of files: a Table whose rows select and open like the cards of a FileCardGrid. A file's first cell is a `TableFile` holding an 80 by 48px `TableMedia` thumbnail and the name; the other cells hold muted text, a person, or presence avatars. Rows are 64px tall.

A click selects, Cmd/Ctrl-click toggles, Shift-click selects a range, and a double click or Enter opens. Space toggles, Up and Down move focus through the rows as one tab stop, Cmd/Ctrl+A selects all, and Escape or a click on empty space clears. Wrap a row's trigger in a ContextMenu for per-file actions.

```tsx
import {
  FileTable,
  FileTableRow,
} from "@agent-native/toolkit/ui/base-ui/file-table";
import {
  TableBody,
  TableCell,
  TableFile,
  TableMedia,
} from "@agent-native/toolkit/ui/base-ui/table";
import { useState } from "react";

export function FileTableExample({ open }: { open: (id: string) => void }) {
  const [selected, setSelected] = useState(new Set<string>());
  return (
    <FileTable
      selectedIds={selected}
      onSelectedIdsChange={setSelected}
      onOpen={open}
    >
      <TableBody>
        <FileTableRow fileId="a">
          <TableCell>
            <TableFile>
              <TableMedia />
              Landing page
            </TableFile>
          </TableCell>
          <TableCell>6 minutes ago</TableCell>
        </FileTableRow>
      </TableBody>
    </FileTable>
  );
}
```
