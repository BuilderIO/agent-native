Use `PropertyNumber` for a single editable measure and `LayoutDimensions` for a width and height that can share an aspect-ratio lock. Supply `null` for a mixed dimension and `"mixed"` for differing lock states. A mixed value stays distinguishable from zero.

```tsx
import { LayoutDimensions } from "@agent-native/toolkit/ui/base-ui/layout-properties";

<LayoutDimensions
  width={width}
  height={height}
  locked={locked}
  onLockChange={setLocked}
  onEdit={editSelection}
/>;
```

Both axes must fit the size limits at the chosen ratio. A zero-width or zero-height frame can keep an existing ratio but cannot define a new one. For mixed dimensions, pass `lockDisabled` when any unlocked target fails `canLockAspectRatio(width, height, limits)`.

Drag a numeric prefix one pixel per step for fine adjustments. In `onEdit`, apply previews to the geometries captured at the start of the gesture. Use `resizeLayout` on each target so a locked frame keeps its own aspect ratio. Write one history entry on commit and discard the preview on cancel. When switching selections, key the fields by selection identity so an unfinished edit cannot affect a new target.

Compose `AutoLayoutControls` when the selection also supports flow, alignment, gaps and padding. Provide full field labels for short visual prefixes such as W and H. The validation example keeps invalid input editable so someone can correct it from the keyboard.

### Numeric expressions

With `expressions`, type `10+5` to replace a value or start with `+10`, `-5`, `*2` or `/2` to change it relative to the original. For a negative absolute value, type `=-5` or omit `-` from `relativeOperators`. Normal arithmetic precedence applies. Starting from 20, `*2+3` gives 43. Bounds and precision apply to the result, so a minimum of 10 still lets `+2` produce 22.

Arrow keys adjust a valid draft and commit once. Hold Shift for ten steps or Alt for a tenth of a step. An invalid draft stays available for correction when you press an arrow. Enter or blur discards rejected math and calls `onInvalidExpression(text)` without writing to history. Set a localized `error` from this callback and clear it on `onDraftChange` or cancellation. If you use `onTextCommit` to accept custom text such as “Auto”, that callback owns validation.

For differing values, pass `value={null}`, a localized `placeholder` and `onRelativeEdit`. Evaluate its `expression` with `evaluateRelativeEdit(expression, original, options)` for each selected item. Pass the field's unit, precision and bounds. Each result contains `value` and `normalized`. If any result is `null`, reject the whole edit and report the error. Otherwise save all changed items in one undo step. The optional `delta` is present only for a plain keyboard nudge. [Try expressions](?path=/story/patterns-layout-properties--expressions).

See [Number Field](?path=/docs/components-number-field--docs) for numeric input, stepping and scrubbing.

Pass `locale` to match the user's number format. With `de-DE`, typing `-8,75` commits the number `-8.75`. [Try localized input](?path=/story/patterns-layout-properties--localized-position-field).
