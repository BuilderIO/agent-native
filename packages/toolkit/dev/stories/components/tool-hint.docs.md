A ToolHint is the one bar a canvas shows while a tool is armed, so every tool says what it does in the same place and the same words' shape: the tool's name, one line saying what to do, the keys that finish or leave it, and the tool's own action.

Give every armed tool a hint, except a tool whose job is selecting. Put the action in `ToolHintActions` only when the tool has one, such as Done for a path that has points. Write each key as a `ToolHintKey` with the key's name in `keys` and the verb as its children. The caller positions the bar; it never moves between tools.

Use `tone="outline"` when the bar asks the viewer something and `tone="accent"` when it reports a state the viewer is in, such as a live spotlight. A `ToolHintLead` names who or what the bar is about: one initial (fill it with `--tool-hint-lead-fill`) or the accent `dot`.

```tsx
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  ToolHint,
  ToolHintActions,
  ToolHintKey,
  ToolHintKeys,
  ToolHintLabel,
  ToolHintText,
} from "@agent-native/toolkit/ui/base-ui/tool-hint";

export function Example() {
  return (
    <ToolHint>
      <ToolHintLabel>Pen</ToolHintLabel>
      <ToolHintText>Click to place points</ToolHintText>
      <ToolHintKeys>
        <ToolHintKey keys="Enter">Finish</ToolHintKey>
        <ToolHintKey keys="Esc">Exit</ToolHintKey>
      </ToolHintKeys>
      <ToolHintActions>
        <Button>Done</Button>
      </ToolHintActions>
    </ToolHint>
  );
}
```
