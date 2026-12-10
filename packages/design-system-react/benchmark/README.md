# Editor discovery benchmark

Run these commands from `packages/design-system-react` after building the foundation and running `pnpm build` here. Use the same built release for both arms. The benchmark lives in the repository and is excluded from the published package.

## Measure retrieval

```sh
node benchmark/run.ts
```

The JSON report contains the package version, module counts, both sets of scores and one pair of ranks per task. Confirm the enriched module count matches the release you intend to measure. A build with zero enriched modules cannot establish the effect of intent metadata.

Each of the 25 English prompts in [tasks.json](tasks.json) has one primary public import and an observable check. Supporting modules may be useful. A hit requires the designated primary path. Only the prompt goes to search. Freeze the corpus before running the comparison. Record ambiguous results and add independent held-out tasks for future tuning.

- **Literal** splits runtime exports and module basenames at word and camel-case boundaries, folds case and sums `ln(1 + moduleCount / matchingModuleCount)` once per distinct matching query term. Ties follow manifest order. There is no stemming or intent metadata.
- **Intent** calls the built `searchDesignSystem(prompt)` unchanged. The comparison covers the combined effects of ranking, normalization and metadata.
- **Hit at 1, 3 and 5** is the fraction of prompts whose primary import appears by that rank. **MRR at 5** averages reciprocal rank over all prompts. A miss appears as `null` and contributes zero. Scores range from 0 to 1.

The package test runs `node benchmark/run.ts --check`. It requires valid, nonempty intents on every module, at least 15 first-place hits and 20 top-three hits out of 25, and a gain of at least 0.10 in MRR at 5 over literal search. The command prints the full report even when the gate fails.

This deterministic test measures discoverability. It cannot establish whether an agent can implement, debug or verify an editor.

## Run a paired agent trial

1. Pin a model revision, settings, host lockfile, package tarballs, browser and resource limits. Use a blank React 19 TypeScript host with the scoped stylesheet and equivalent build and browser tools in every session. Record those details and the corpus revision. Predeclare a time and tool-call budget.
2. Use `node benchmark/run.ts --prompts` to obtain the blinded prompts and checks. Run every task twice in separate fresh sessions. Start odd IDs with the literal arm and even IDs with the intent arm. Never reuse a transcript, solution or assistant memory. Keep the repository, gold labels, search implementation and full manifest outside the agent sandbox.
3. Expose a single lookup tool backed by one of the following commands on the evaluator's machine. Pass the agent's exact query as one argument using an argument array. Keep the arm secret. Both return up to five paths with the same export and type fields. Permit declaration lookup and imports for returned modules in both arms. Disable network and other discovery channels.

   ```sh
   node benchmark/run.ts --lookup literal "agent query"
   node benchmark/run.ts --lookup intent "agent query"
   ```

4. Give each agent the same instruction with the chosen prompt and check.

   > Implement the requested behavior using the package's public modules. Identify the primary import path, run the host checks, and provide the code and evidence. Keep document state and undo in the host. Use the supplied lookup tool for discovery.

5. Save the transcript, code diff, build output, test trace and elapsed time for every attempt, including failures. Have a reviewer blinded to the arm verify the actual primary import and independently reproduce the task check. Mark `build` true only for a clean typecheck and build. Mark `behavior` true only if every part of the case passes. Mark `accessible` true only after verifying names, keyboard operation, visible focus and dismissal where applicable. For headless tasks verify the code runs without a DOM and record that evidence in place of UI checks. Retain failed and timed-out attempts with failed checks marked false and the observed resource usage. Record a missing answer as a null path.
6. Store a JSON object with the exact package `version`, nonempty strings for `model`, `settings` and `reviewer`, and a `runs` array. Each run has the following fields.

   | Field                             | Required value                                                                |
   | --------------------------------- | ----------------------------------------------------------------------------- |
   | `id`, `arm`                       | Task ID as a string, including leading zero, and either `literal` or `intent` |
   | `path`                            | Actual primary import string or `null`                                        |
   | `build`, `behavior`, `accessible` | Three independent booleans                                                    |
   | `seconds`, `calls`                | Positive elapsed seconds and nonnegative integer tool-call count              |
   | `evidence`                        | Nonempty reference to the reviewed artifacts, including failure traces        |

7. Run `node benchmark/run.ts --score results.json`. Validation rejects a version mismatch, incomplete or duplicate pairs, unknown tasks or arms, missing fields and invalid measurement types. The scorer checks record structure. The reviewer must verify artifact contents. A wrong or missing path counts as a miss. Success requires the exact primary import and all three checks. Compare correct-path rate, task success rate, mean seconds and mean calls by arm. Inspect paired failures before drawing conclusions. Report the fixed suite size and repeat the complete trial with fresh sessions to study variability.

No model trial is executed by these commands. Publish agent scores only alongside the reviewed evidence.

## Compare releases

```sh
node --test benchmark/release.test.ts
node benchmark/release.ts > report.json
node benchmark/release.ts --previous report.json --trial reviewed.json > next.json
```

The [benchmark workflow](../../../.github/workflows/design-system-benchmark.yml) runs on relevant pull requests, manual dispatch and successful stable publication from main. It compares the candidate with the last successful stable scorecard and retains the JSON for 90 days. The first run has a null comparison. A missing archived report after a prior run fails the download. An incompatible corpus fails comparison. Record a new, separately identified baseline when deliberately changing the suite.

Read `comparison.retrieval` for metric changes and `losses` for queries that fell in rank, including hits lost from the first five. A positive change indicates a larger value. Each metric has a direction-aware regression flag. Changes are advisory while the retrieval gates remain mandatory. The benchmark reads reviewed trials from `benchmark/reviews/<package-version>.json` when supplied. Without a trial the report says `unmeasured`. Keep raw traces outside the public repository and use sanitized evidence references. Comparisons skip agent deltas if either trial is absent or model or settings differ. CI runs no models.

## Evaluate four agent setups

Use the same clean host, budget, blinded review and 25 prompts as the paired study. This is a separate 100-session trial. Rotate the starting setup by task ID, cycling through all four in fresh sessions. Hold the model revision, limits, host, browser and task checks constant. Record the installed versions of all tools. Expose only the resources in each setup. The harness may inspect the final code and run independent checks after every session.

| Arm            | Resources supplied to the agent                                                          |
| -------------- | ---------------------------------------------------------------------------------------- |
| `readme`       | Package README and public TypeScript declarations                                        |
| `instructions` | The above plus the installed design-system skill                                         |
| `mcp`          | The above plus the package's read-only MCP discovery tools                               |
| `validation`   | The above plus the design-system validator and its actionable diagnostics during editing |

The same build and browser tools are available throughout. Keep the benchmark and review files out of the host. A second reviewer should replay disputed cases before scoring. For visual review compare the same viewport in light and dark modes. Rate hierarchy, spacing, clipping and focus visibility together on a scale from 1 (unusable) through 3 (usable with visible defects) to 5 (production ready). Average the two theme ratings. Give missing UI zero and mark behavior false.

Supply `version`, `corpus` from the release report, `model`, `settings`, `reviewer` and `runs`. Each row requires `id`, `arm`, `path`, `evidence`, `calls`, `seconds`, `behavior` and the following observations. Preserve failed attempts and use null for a missing primary path. Set boolean checks to false when the required behavior is absent. For counts, audit only the code added by the agent.

| Metric and target               | Evidence recorded for each task                                                                                                                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public imports 100%             | `publicImports` is true when the solution uses a primary public import and every design-system import resolves through the documented export map.                                                                  |
| Invented APIs 0                 | `inventedAPIs` counts nonexistent exports, props, methods and event fields.                                                                                                                                        |
| Typecheck 100%                  | `typecheck` records the result of the same clean typecheck for each submission.                                                                                                                                    |
| Selection ≥95%                  | `path` matches the designated primary module.                                                                                                                                                                      |
| Semantic tokens ≥98%            | Count token-eligible style decisions in `tokenUses` and violations in `tokenViolations`. Exclude authored artwork values. Score compliant decisions divided by eligible decisions.                                 |
| Unnecessary controls ≤5%        | Count rendered controls in `controls` and redundant or unrequested ones in `unnecessaryControls`. Score redundant controls divided by all controls.                                                                |
| Critical accessibility issues 0 | `criticalA11y` counts distinct critical findings across automated and manual keyboard and assistive-technology checks.                                                                                             |
| Correct lifecycle ≥95%          | `lifecycle` records whether preview, commit, cancellation, focus and undo work as applicable on tasks 01, 03, 04, 07–10, 12, 14, 15, 17, 18, 21 and 24. Use null elsewhere.                                        |
| Unassisted success ≥90%         | `assisted` is true after human intervention. Success requires no intervention, correct selection, behavior, public imports, typecheck, applicable lifecycle and no invented APIs or critical accessibility issues. |
| Visual quality ≥4.5/5           | `visual` is the reviewed score. Use null only on headless tasks 02, 11 and 13, which also require zero control and token counts.                                                                                   |

Rates use all 25 attempts in each arm except the fixed 14 lifecycle and 22 visual tasks, and the two decision-level ratios. The scorer rejects zero overall decision coverage. Each arm reports its missed targets and failed task IDs. Missing targets in the validation arm make a reviewed release check fail. Earlier arms measure the effect of each added resource. The scorer validates structure and arithmetic. Reviewers remain responsible for the evidence.

### Check and replay a submission locally

From this package, run the following after building the foundations and React package. Replace the paths with a fresh submission and a unique evidence directory for each attempt.

```sh
node benchmark/check-submission.ts react
node benchmark/check-submission.ts react /tmp/trial/App.tsx
node ../toolkit/dev/visual-regression/replay-submission.ts /tmp/trial/App.tsx /tmp/trial/evidence react
```

Use `model` in place of `react` for tasks 02, 11 and 13. Without a file the checker prints the common starter. With a file it checks static imports, the installed declarations and a separate host that calls the default export. The React host supplies no props. Model tasks must return a synchronous object or array.

Replay only reviewed local files in an isolated checkout. The build runs on the host. Chromium blocks network requests during replay and records a screenshot and accessibility tree per theme or a JSON result for a model task. Keep compiler failures, timeouts and connection errors in the trial ledger. Record retries separately. Inspect the task-specific acceptance criteria, keyboard behavior and visual result before assigning a score.
