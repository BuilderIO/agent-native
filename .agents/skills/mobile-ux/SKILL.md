---
name: mobile-ux
description: >-
  Build responsive mobile interactions and finger-tracking gestures for
  touchscreens and WebViews. Use when adding or fixing a swipe, drag, sheet,
  drawer, pager, pull-to-refresh, reorder, or touch-driven navigation.
scope: dev
---

# Mobile UX

Use `useDragGesture` from `@agent-native/core/client/use-drag-gesture` (or
framework-agnostic `createDragGesture` from
`@agent-native/core/client/drag-gesture`) for every one-axis drag. Read its
`drag-gesture.spec.ts` before changing the primitive. The constants below are
verified against Ionic Framework source as design references; use the shared
primitive's contract for this repo.

## Gesture mechanics

| Concern | Ionic reference | Required behavior here |
|---|---|---|
| Arbitration | `createGesture` defaults to 10px slop and 40° max angle; `ion-item-sliding` overrides slop to 5px. The recognizer evaluates direction after slop. | Keep the shared primitive's 10px slop and 1.25× axis win. Don't copy Ionic's one-shot recognizer or weaken scroll arbitration. |
| Native scroll | Ionic content uses `touch-action: pan-x pan-y pinch-zoom`; item sliding uses a horizontal gesture and temporarily disables vertical content scrolling only after capture. | Set `touch-action` for the perpendicular native scroll. Call `preventDefault()` only after a gesture is locked; never block `touchstart`. |
| Velocity | Ionic item sliding opens on release above 0.3px/ms if the finger is past the options midpoint. Sheets project `deltaY + velocityY × 350ms` to select a snap point. | Keep the shared primitive's 80ms velocity window and 0.45px/ms flick threshold past 16px. Treat these Ionic values as component-specific references, not universal thresholds. |
| Resistance | Item sliding applies a 0.55 factor to travel beyond the revealed options width. | Use the shared primitive's rubber-band equation outside bounds; don't add a second resistance layer. |
| Frame work | Ionic item sliding writes `translate3d` while moving and restores its transition on release. | Write transforms at most once per animation frame. No React render, layout property animation, or CSS transition while tracking. |
| Settle | Ionic item sliding uses `transform 500ms cubic-bezier(.36,.66,.04,1)`. | Use shared `settle()`: `cubic-bezier(0.22,1,0.36,1)`, 320ms, or 0ms for reduced motion. |

Respect the iOS back gesture: ignore starts in the first 24px from the left
edge. Keep `will-change: transform` only during the drag and settle. For a
vertical sheet drag inside scrollable content, start only when the scroller is
at the edge being pulled from; put `touch-action: pan-x` on the handle, not the
scrolling list.

## Commit and undo

For destructive swipe actions, use a two-phase commit: track and settle the
row offscreen with `translate3d`, then measure and collapse its height before
unmounting it. Keep the undo action available in a composited toast until its
undo window expires. Do not collapse height while the finger is moving. Ionic's
`ion-item-sliding` implements reveal/expand actions, not this delete-and-undo
sequence; this is an app-level interaction requirement.

## Responsive surfaces

- Choose the surface by task and viewport: use a consistent bottom sheet for
  mobile portrait actions; use an anchored popover for tablet/desktop actions,
  positioned before paint, clamped to the viewport, and flipped to the opposite
  side when it won't fit. Do not select popover versus drawer by data column.
- Treat 768px as this app's responsive breakpoint only when the product defines
  it. Ionic uses `>=768px` for card-modal behavior; it does not define a universal
  sheet/popover breakpoint. Ionic popovers calculate trigger-relative position,
  safe-area offsets, and flip placement when needed.
- For mobile detail views, let the primary scroll run edge-to-edge beneath
  translucent, `backdrop-filter` floating header/footer controls. Apply safe-area
  insets to those controls. Avoid nesting the main detail scroll inside a card.
  Ionic `ion-content fullscreen` scrolls under headers/footers and accounts for
  offsets; the floating blur treatment is an app-level design rule.

## Navigation and loading

- Keep recently visited tabs mounted in a bounded LRU pool where the app owns
  the view lifecycle. Switching between retained tabs should reveal the cached
  view immediately; never discard a live WebView merely because its tab lost
  focus. Ionic `ion-tabs` toggles tab activity, but does not itself provide an
  LRU pool or promise 0ms switches.
- Hydrate from local cache immediately and revalidate in the background. Don't
  flash a loading spinner when opening a tab or inbox with usable cached data.
- Preload adjacent likely destinations on desktop and mobile. Keep app chrome
  mounted during navigation; use local skeletons for missing content instead
  of blanking the whole app with a full-page skeleton.
- Choose the gesture model deliberately: use page-swipe paging for bounded
  adjacent views such as a 2–3 day calendar; use horizontal scroll with
  swipe-to-action only when the content itself is a horizontal scroller. Never
  let a page pager steal a gesture from a horizontally scrollable child.

## Touch styling

- Controls: `-webkit-tap-highlight-color: transparent`, a visible `:active`
  state, and `touch-action: manipulation`.
- Draggable surfaces only: `-webkit-touch-callout: none` and `user-select:
  none`. Never apply these to readable content.
- Use `canStart` to gate on the relevant scroll edge or interaction state.
  Restore any temporarily disabled scrolling on every end, cancel, and teardown
  path.

## Verify

- Exercise gesture math through `resolveDragAxisLock`, `rubberBand`,
  `createVelocityTracker`, `createThresholdCrossing`, and `resolveDragRelease`;
  do not duplicate those algorithms in app code.
- On iOS Simulator or a device, check real swipes with Safari Web Inspector's
  Rendering Frames. A React commit or avoidable style recalculation during a
  tracked drag is a bug. WebKit automation cannot synthesize real swipes.
