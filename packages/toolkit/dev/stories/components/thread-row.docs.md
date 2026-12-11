A ThreadRow is one comment thread in a list: overlapping avatars, a meta line with the author, time and place, a preview clamped to two lines, and a replies line. An unread thread shows a dot at the end of its header; the open thread is tinted with `selected`.

```tsx
import {
  ThreadRowList,
  ThreadRow,
  ThreadRowHeader,
  ThreadRowIndicator,
  ThreadRowMeta,
  ThreadRowBody,
} from "@agent-native/toolkit/ui/base-ui/thread-row";

export function ThreadPreview({ onOpen }: { onOpen: () => void }) {
  return (
    <ThreadRowList>
      <li>
        <ThreadRow unread selected onClick={onOpen}>
          <ThreadRowHeader>
            <ThreadRowIndicator dot />
          </ThreadRowHeader>
          <ThreadRowMeta>
            <span>Ana</span>
            <span>Yesterday</span>
          </ThreadRowMeta>
          <ThreadRowBody>Copy button needs a copied state.</ThreadRowBody>
        </ThreadRow>
      </li>
    </ThreadRowList>
  );
}
```
