A LoadingScreen is the one full-area wait for a document that is still opening: the brand mark breathing over an optional progress bar. It stays invisible for its first 200ms (`--loading-screen-delay`), so an open that finishes sooner never shows it, then fades in.

Pass the brand mark as children. Give `value` a number from 0 to 100 when the work can report progress, `null` for an indeterminate bar, and leave it out to show the mark alone. Show the bar only when the wait is expected to be long, and drive it from real events such as bytes or stages completed. Hold the screen for a short minimum once it has appeared so a load that ends just after the delay does not flash.

```tsx
import { LoadingScreen } from "@agent-native/toolkit/ui/base-ui/loading-screen";

export function Example() {
  return (
    <LoadingScreen label="Opening design" value={42}>
      <img src="/logo.svg" width={40} height={40} alt="" />
    </LoadingScreen>
  );
}
```
