---
name: mobile-ux
description: >-
  Finger-tracking gestures and touch behavior in mobile WebViews (iOS
  WKWebView, mobile Safari/Chrome). Use when adding or fixing a swipe, drag,
  sheet, drawer, pager, pull-to-refresh, reorder, or any element that follows
  the finger, or when a touch interaction feels janky, laggy, or fights scroll.
scope: dev
---

# Mobile UX: gestures that track the finger

Use `useDragGesture` from `@agent-native/core/client/use-drag-gesture` (or
the framework-agnostic `createDragGesture` from
`@agent-native/core/client/drag-gesture`) for every one-axis drag. Do not
hand-roll a `touchmove` loop. Specs and their constants are the contract;
read `drag-gesture.spec.ts` before changing behavior.

```tsx
import { useDragGesture } from "@agent-native/core/client/use-drag-gesture";

const rowRef = useRef<HTMLDivElement>(null);
const surfaceRef = useRef<HTMLDivElement>(null);
const gesture = useDragGesture(rowRef, {
  axis: "x",
  target: () => surfaceRef.current,
  threshold: 84,
  bounds: { max: 0 }, // left-only; rubber-bands to the right
  onThresholdChange: (armed) => armed !== 0 && haptic("light"),
  onEnd: ({ commit }) => {
    if (commit === -1) {
      void gesture.current?.settle(-rowWidth).then(() => archive(id));
    } else {
      void gesture.current?.settle(0);
    }
  },
});
```

React state changes only in `onEnd` (or after `settle` resolves). The
primitive already does the parts below; the rules are here so a reviewer can
tell a hand-rolled gesture is wrong.

## What the primitive guarantees

| Concern | Behavior |
|---|---|
| Rendering | `translate3d` written to `target.style` once per `requestAnimationFrame`; zero renders while dragging |
| Axis lock | `idle → tracking → locked \| rejected`; 10px slop; locks only when the gesture axis wins by 1.25× |
| Scroll | `touch-action: pan-y` (x drags) or `pan-x`; non-passive `touchmove` calls `preventDefault()` only once locked, so the perpendicular native scroll and its momentum are untouched |
| iOS back swipe | Touches starting at `clientX < 24` are ignored (`edgeGuardPx`) |
| Velocity | 80ms rolling window, px/ms; a paused finger releases at 0 |
| Commit | Past `threshold`, or a ≥0.45 px/ms flick past 16px; a fast flick back toward the origin cancels |
| Bounds | iOS rubber band `(1 - 1/(x·0.55/d + 1))·d` outside `bounds` |
| Haptics | `onThresholdChange` fires once per crossing, with 8px hysteresis |
| Release | `settle()` uses `cubic-bezier(0.22, 1, 0.36, 1)` over 320ms (0 under reduced motion) and clears `will-change` on `transitionend`, with a timer fallback |
| Ghost click | The click WebKit synthesizes after a locked drag is swallowed for 250ms |
| Multi-touch / cancel | A second finger or `touchcancel` ends with `cancelled: true, commit: 0` |

## Never

- `setState`, a store write, or a `style` prop that changes per `touchmove` or
  `pointermove`. Each one is a React render per frame. Calendar v1
  `use-event-drag` and the `MessageQueueDrawer` reorder are known offenders.
- Animate `left`, `top`, `margin`, `width`, or `height` to follow a finger.
  Animate `transform` only. Collapse a row after its exit animation, not while
  it moves.
- Leave a CSS `transition` on the element while it tracks. The first frames lag
  behind the finger. Do not toggle it with a React-state data attribute either;
  that lands a frame late.
- Call `preventDefault()` on `touchstart`, or on `touchmove` before the axis
  locks. It kills taps and vertical scroll.
- Use React `onTouchMove` to cancel scroll. React attaches touch listeners as
  passive, so `preventDefault()` there is ignored.
- Start a horizontal gesture from the left 24px. iOS owns that edge for back
  navigation. If an app really needs an in-app edge-back, gate it on the native
  shell and pass `edgeGuardPx: 0` only there.
- Fire a haptic on every frame past the threshold, or with no hysteresis.
- Commit on distance alone. Users flick.
- Keep `will-change: transform` after the drag settles. Every promoted layer
  costs GPU memory on long lists.

## Vertical drags on scrollable content

For sheets, drawers, and pull-down, start only when the scroller is at the
edge you are pulling from, so the drag continues the scroll instead of
fighting it:

```ts
canStart: () => scrollerRef.current?.scrollTop === 0,
axis: "y",
bounds: { min: 0 },
```

`touch-action: pan-x` on a sheet handle is correct. Put it on the handle, not
on a list that must still scroll.

## Baseline touch CSS

- Controls: `-webkit-tap-highlight-color: transparent` with a real `:active`
  state, and `touch-action: manipulation` to drop the double-tap-zoom delay.
- Draggable surfaces only: `-webkit-touch-callout: none` and
  `user-select: none`, so long-press does not open the callout or select
  text mid-drag. Never apply these to readable content.

## Verifying

- Unit: the pure functions (`resolveDragAxisLock`, `rubberBand`,
  `createVelocityTracker`, `createThresholdCrossing`, `resolveDragRelease`)
  carry the gesture math. Test app behavior through them, not through a
  re-implementation.
- Device: WebKit automation cannot synthesize real swipes. Check feel in the
  iOS Simulator or a device, with Safari Web Inspector's Timelines → Rendering
  Frames. Any frame with a "Recalculate Style" or a React commit during the drag
  is a bug.
