# Bind a corner radius to a design token

Give the field a catalog of compatible values. Its child edits the literal radius when the property is unbound.

```tsx
import { PropertyNumber } from "@agent-native/design-system-react/layout-properties";
import {
  PropertyTokenField,
  useTokenBinding,
  type PropertyBinding,
} from "@agent-native/design-system-react/property-token";
import { useState } from "react";

const radii = [
  { id: "small", label: "Small", value: 4 },
  { id: "large", label: "Large", value: 16 },
];

export function RadiusField() {
  const [radius, setRadius] = useState<PropertyBinding<number>>({ value: 8 });
  const binding = useTokenBinding(radius, radii, setRadius);
  return (
    <PropertyTokenField
      binding={binding}
      label="Radius token"
      format={(n) => n + " px"}
    >
      <PropertyNumber
        label="Radius"
        min={0}
        value={binding.resolved}
        onEdit={(edit) => {
          if (edit.phase === "commit") setRadius({ value: edit.value });
        }}
      />
    </PropertyTokenField>
  );
}
```

Choose Large, then detach it. The number field returns with a literal value of 16. Store the binding in the document and use its resolved value for rendering. The [headless model](./property-token-model.md) also distinguishes deleted tokens from literal values.
