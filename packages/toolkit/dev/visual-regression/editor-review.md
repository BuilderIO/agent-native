# Editor visual release review

The Storybook check compares seven in-progress editor scenes in light and dark against the latest successful main capture. It runs in the source pull request so the design review happens before changes join the shared npm release. The wider Storybook screenshot report stays advisory.

## Approving a visual change

1. Download the current run’s `editor-review` artifact and open `index.html`. Inspect every new and changed scene. Expand **Show previous** to see the reference. The first run requires review of every scene. If the job reports a missing or expired main artifact, rerun the main workflow to restore it.
2. Exercise the corresponding stories in the preview. Use the keyboard and pointer. Reject clipping, ambiguous selection, lost focus, a hard-to-find error or an incorrect undo. Record the specific interaction and appearance in the review.
3. A human repository member, owner or collaborator other than the author approves the current PR head. Include the exact line from the job summary on its own line in the approval. It contains the tested merge SHA. Rerun the failed Build job. A new head or merge SHA needs fresh review. A dismissal or subsequent request for changes supersedes that review.
4. The required Build check consumes the review count only after Storybook uploads its evidence. A missing count fails Build. A bypass merge can skip the review. The shared npm publisher does not repeat this PR check.

Interaction, layout and load failures must be fixed before approval. The capture check compares decoded pixels when PNG bytes differ. It allows at most 25 pixels of antialiasing variation with a maximum channel difference of eight levels. One larger difference requires review.

## Reviewer checklist

| Scene           | Check in both appearances                                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Layers          | The selected tree row, canvas outline, width and inspector all identify the same frame. A long layer name leaves the row controls reachable.      |
| Presets         | The open menu stays within the width column. The adjacent height remains readable. Escape restores the trigger.                                   |
| Resize          | Halve the frame. Links stay clear of Log in. Undo restores the original geometry.                                                                 |
| Mixed selection | Inspect 100 selected layers. The group, focused field, mixed placeholder and individual layer hierarchy remain distinct. Enter 512 and undo once. |
| Validation      | Enter 400 for a 320 px parent. The last valid cover stays in place. Read the error and cancel with Escape.                                        |
| Recovery        | Commit 200. The selection label and image update together. Undo restores 160.                                                                     |
| Narrow RTL      | At 390 px, open Inspector and focus Width. Check popup placement, focus and scroll access. The artwork retains its own direction.                 |

Before public v1, have independent editors perform these tasks on real documents over a normal workday. Record first and last session task errors, misclicks, focus losses, undo mistakes, repeated zoom adjustments and visual fatigue. Compare both appearances, capture examples and resolve recurring issues before sign-off. The [assistive technology and touch protocol](accessibility.md) covers separate manual checks.

## Local reproduction

Run from the repository root with Playwright installed. Each output directory must differ from its baseline. Compare only captures from the same platform, browser and fonts.

```sh
pnpm --filter @agent-native/toolkit storybook:build
node packages/toolkit/dev/visual-regression/editor-scenes.ts .tmp/storybook-static .tmp/editor-review .tmp/storybook-visual/baseline/editor-workflows
node packages/toolkit/dev/visual-regression/editor-scenes.ts .tmp/storybook-static .tmp/editor-webkit .tmp/webkit-reference webkit
```

A missing reference produces a new scene for review. The local command writes evidence. The PR workflow checks approval using GitHub reviews.
