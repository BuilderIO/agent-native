Use `AgentKitChat` inside `AgentKitProvider` from `@agent-native/toolkit/app/agentkit/react` to render a live thread. The examples here use local snapshots so you can try a failure, approval, or keyboard interaction without running an agent.

- **Empty** and **Complete** show how the opening composer moves below the transcript. Let the host own the available height and navigation.
- **Working** and **Activity** show an action, its target, and elapsed time. Put long inputs and results behind a disclosure. Use a target chip for a file or command and let search text wrap.
- **Question** collects answers. **Approval** asks for permission. Keep these interactions separate so choosing an option never implies consent to an action.
- **Repeated Timeouts** keeps the latest recovery action available and groups earlier attempts in history.
- **Structured Answer** exercises a 400-character identifier, a nested object, a URL, and a 30-item array. Copy the code to get the original text regardless of line wrapping.

Use the conversation parts when a custom renderer needs the same visual hierarchy. Give the visible action a specific name and supply a localized status label for assistive technology.

```tsx
import { IconFileText } from "@tabler/icons-react";
import {
  ConversationActivity,
  ConversationActivityTarget,
} from "@agent-native/toolkit/ui/base-ui/conversation";

export function ReadingFile() {
  return (
    <ConversationActivity
      icon={<IconFileText />}
      label="Reading"
      target={
        <ConversationActivityTarget>QA notes.pdf</ConversationActivityTarget>
      }
      status="running"
      statusLabel="In progress"
    />
  );
}
```
