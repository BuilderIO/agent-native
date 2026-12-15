A GridBackdrop is a static, decorative pattern behind a page: faint dots by default, or square grid lines. It fills its positioned container, sits behind the content and fades out toward the center so text stays calm.

Put it inside a `relative isolate` container. Cell size and the fade are set with the `--grid-backdrop-size` and `--grid-backdrop-mask` inputs.

```tsx
import { GridBackdrop } from "@agent-native/toolkit/ui/base-ui/grid-backdrop";

export function GridBackdropExample() {
  return (
    <div style={{ position: "relative", isolation: "isolate", height: 240 }}>
      <GridBackdrop />
      <h1>Welcome</h1>
    </div>
  );
}
```
