The `@` menu a composer opens for people, agents and other context. `PromptComposer` and `TiptapComposer` draw it from their `mentionItems`; a host picks its look with `mentionPopoverDensity`.

The default density puts each row on one line at the control height, with the description at the end. `"stacked"` is for people and agent pickers, where the description is an identity such as an email: a larger avatar, and the description under the name. A stacked row grows to fit both lines.

```tsx
import {
  type MentionItem,
  PromptComposer,
} from "@agent-native/toolkit/composer";

export function CommentBox({
  people,
  send,
}: {
  people: MentionItem[];
  send: (text: string) => void;
}) {
  return (
    <PromptComposer
      mentionItems={people}
      mentionPopoverDensity="stacked"
      includeDefaultMentionSearch={false}
      onSubmit={(text) => send(text)}
    />
  );
}
```
