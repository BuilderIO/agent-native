# Preserve a value when a token disappears

Save the token ID and the literal fallback together. The model works in a document loader, a server action or a React host.

```tsx
import {
  bindPropertyToken,
  detachPropertyToken,
  inspectPropertyToken,
} from "@agent-native/design-system-react/property-token-model";

const medium = { id: "gap-md", label: "Medium", value: 12 };
const catalog = [medium];
const gap = bindPropertyToken("gap-md", catalog);
const revised = [{ ...medium, value: 16 }];

export const linked = inspectPropertyToken(gap, revised);
export const missing = inspectPropertyToken(gap, []);
export const detached = detachPropertyToken(gap, revised);
```

The linked property resolves to 16. Removing the token produces a missing reference with fallback 12. Detaching against the revised catalog saves 16 as a literal. Keep IDs unique and replace the catalog array when values change.
