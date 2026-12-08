# Editor visual checks

Storybook exercises seven editor scenes in light and dark. Load, interaction, layout and accessibility failures block the build. When CI selects Storybook, Build also requires a valid result after the capture artifact uploads. Screenshot differences are advisory and require no manual approval.

## Inspecting changes

Open `index.html` in the current run’s `editor-review` artifact. Expand **Show previous** to compare a changed scene with the latest successful main capture. The first run marks each scene as new. If CI reports an expired main artifact, rerun the main Storybook workflow to refresh it.

The comparison decodes images when PNG bytes differ. It tolerates up to 25 pixels of antialiasing variation with a maximum channel difference of eight levels. Larger differences appear in the report. Use the Storybook preview to investigate keyboard and pointer behavior.

## Interaction checklist

| Scene           | Check in both appearances                                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Layers          | The selected tree row, canvas outline, width and inspector all identify the same frame. A long layer name leaves the row controls reachable.      |
| Presets         | The open menu stays within the width column. The adjacent height remains readable. Escape restores the trigger.                                   |
| Resize          | Halve the frame. Links stay clear of Log in. Undo restores the original geometry.                                                                 |
| Mixed selection | Inspect 100 selected layers. The group, focused field, mixed placeholder and individual layer hierarchy remain distinct. Enter 512 and undo once. |
| Validation      | Enter 400 for a 320 px parent. The last valid cover stays in place. Read the error and cancel with Escape.                                        |
| Recovery        | Commit 200. The selection label and image update together. Undo restores 160.                                                                     |
| Narrow RTL      | At 390 px, open Inspector and focus Width. Check popup placement, focus and scroll access. The artwork retains its own direction.                 |

Before public v1, have independent editors perform these tasks on real documents over a normal workday. Record first and last session task errors, misclicks, focus losses, undo mistakes, repeated zoom adjustments and visual fatigue. Compare both appearances, capture examples and resolve recurring issues before release. The [assistive technology and touch protocol](accessibility.md) covers separate manual checks.

## Local reproduction

Run from the repository root with Playwright installed. Each output directory must differ from its baseline. Compare only captures from the same platform, browser and fonts.

```sh
pnpm --filter @agent-native/toolkit storybook:build
node packages/toolkit/dev/visual-regression/editor-scenes.ts .tmp/storybook-static .tmp/editor-review .tmp/storybook-visual/baseline/editor-workflows
node packages/toolkit/dev/visual-regression/editor-scenes.ts .tmp/storybook-static .tmp/editor-webkit .tmp/webkit-reference webkit
```

A missing reference marks a scene as new. Open `index.html` in the output directory to inspect the local report.
