A Button runs an action, such as saving a document or adding a row. Its text names what will happen. Inside a form, an explicit `type="submit"` routes activation through the form’s submit handler.

A label wider than its button ellipsizes inside the button’s padding on both sides, and the icon keeps its size. Keep the full text in the accessible name or a tooltip.

During `loading`, the button keeps its name and intrinsic width, displays a spinner and prevents another activation. An icon beside a visible label can be decorative.

```tsx
import { Button } from "@agent-native/toolkit/ui/base-ui/button";

export function ButtonExample({ saving = false }: { saving?: boolean }) {
  return (
    <Button type="submit" loading={saving}>
      Save changes
    </Button>
  );
}
```

`Button` and `IconButton` pass `loading` and `disabled` to `className`, `style` and `render` callbacks. Loading also sets `disabled`. Use `<DialogTrigger render={<Button />}>Save</DialogTrigger>` to keep one focusable button. In the button’s click handler, call `event.preventBaseUIHandler()` to stop the trigger from opening the dialog.

[Base UI behavior and API](https://base-ui.com/react/components/button)
