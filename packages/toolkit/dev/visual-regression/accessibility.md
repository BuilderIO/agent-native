# Editor accessibility checks

Build Storybook from the repository root and run the native keyboard checks with both Playwright engines installed.

```sh
pnpm --filter @agent-native/toolkit storybook:build
node packages/toolkit/dev/visual-regression/check-focus.ts .tmp/storybook-static
```

The optional final argument selects `chromium` or `webkit`. CI runs the Chromium check. Open each story in its own canvas tab for a manual pass so the Storybook toolbar stays outside the tab sequence.

## Focus and speech

Base UI uses temporary focus guards to redirect keyboard navigation. Storybook excludes those nodes from its automated accessibility scan. Inspect the entire document with overlays open as well. Record any `aria-hidden-focus` or `aria-command-name` findings, the affected nodes and the corresponding screen-reader behavior. Retain the guards during testing.

Use VoiceOver with Safari and Chrome on macOS and NVDA with a supported Windows browser. Record versions, keyboard navigation settings, spoken names, roles and states, and the control that holds focus after each action. Repeat with screen-reader navigation in addition to Tab. Flag any extra blank or unnamed stop, duplicate announcement, lost focus or reachable background control inside a modal.

| Story                      | Actions                                                                                           | Expected result                                                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Dialog / Nested            | Open both dialogs. From Inner field, press Shift+Tab, Tab, Tab and Shift+Tab. Press Escape twice. | Focus cycles through Close and Inner field. Each Escape restores the corresponding trigger. The inner dialog title is announced on entry. |
| Popover / Inside Dialog    | Open Edit layer, then Dimensions. Press Escape, Shift+Tab, Tab and Escape.                        | Width receives focus. Focus returns to Dimensions, cycles through Close and Dimensions, then returns to Edit layer.                       |
| Menu / Tab From Submenu    | Open the menu, navigate to Export, open its submenu, then Tab and Shift+Tab.                      | PDF receives focus in the submenu. Tab closes both menus and reaches Save document. Shift+Tab returns to Open menu.                       |
| Combobox / Search In Popup | Open Time zone with ArrowDown, type Tokyo, press ArrowDown and Enter, then Tab and Enter.         | The input and matching option are announced. Selecting restores the trigger. Only the final Enter saves Asia/Tokyo.                       |

## Physical touch and editing

Run Editor Workspace / Dockable on an iPhone with Safari and VoiceOver and an Android phone with Chrome and TalkBack. Repeat using touch with speech off. Record model, OS, browser, orientation and text size.

1. Swipe to a layer disclosure and activate it. Confirm the expanded state is announced. Tap near its edge and verify the intended row expands without changing its neighbor.
2. Switch to Inspector. Edit a numeric field with the software keyboard visible. Confirm the value and validation message remain reachable. Cancel and verify the original value.
3. Rotate while a popup is open. Dismiss it and confirm the trigger remains visible and reachable. Check the same flow with larger text and RTL chrome.
4. Move a layer without dragging. Verify its new position, selection and a single undo. Check the same operation with a pointer.

Keep emulation, native keyboard runs and listening results separate. For every failure, record the story, input sequence, expected and observed behavior, and whether it reproduces with a minimal Base UI example.
