# Open pull request CI audit

Audited November 30, 2026. The [inventory](inventory.csv) records each of the 220 open pull requests once, with its full head SHA, GitHub rollup, mergeability and review decision. The inventory reflects the initial audit. The follow-up table records the later work.

## Initial audit

| GitHub check rollup | Pull requests |
| --- | ---: |
| Success | 115 |
| Failure | 103 |
| Pending | 2 |

Of the 103 red heads, 66 had a failed required check, 36 had only auxiliary failures, and [#8241](https://github.com/BuilderIO/agent-native/pull/8241) had a cancelled required check and no required failure. These counts use the required contexts listed in the [main branch rules](https://github.com/BuilderIO/agent-native/rules). The audit compares the paginated pull request list with each GraphQL head SHA and reads the latest check runs and commit statuses for every red head. Six open pull requests targeted another base.

GitHub also reported 49 merge conflicts, including six on Shawn's branches. Review decisions were required on 185, approved on 23, changes requested on six, and absent on six. Ten pull requests were drafts. [#9855](https://github.com/BuilderIO/agent-native/pull/9855) was the only head in this snapshot with a successful rollup, approval, mergeability and ready-for-review state together.

## Most frequent failed checks

Several checks can fail on one pull request. Build and Fast tests can summarize upstream job failures.

| Check | Role on main | Failed heads |
| --- | --- | ---: |
| Fast tests | Required | 40 |
| Design changed-spec diagnostics | Auxiliary | 38 |
| Lint & format | Required | 32 |
| Build | Required | 31 |
| Feedback fix proof | Auxiliary | 21 |
| Security guards | Auxiliary, can feed Build | 20 |
| Mutation test changed Core lines | Auxiliary | 12 |
| Content convergence | Required | 8 |

## Fixes and verification

- Retried one failed Fast lane on #10079 after reproducing the harness's unhandled promise rejection during process cleanup. All ten required checks passed on the original head. [Fast tests](https://github.com/BuilderIO/agent-native/actions/runs/46223488044/job/141955547143)
- Removed the new prose comment flagged by Security guards on #10096. Build, Fast tests and Lint & format passed, and seven other required checks skipped under their normal conditions. [CI run](https://github.com/BuilderIO/agent-native/actions/runs/46447406789)
- Resolved the #10069 conflict by preserving both sets of imports. GitHub reported the new head mergeable. All 13 targeted JSX handoff tests passed locally. [CI run](https://github.com/BuilderIO/agent-native/actions/runs/46448859985)
- The independent fixes for the inspector count and boolean-subtract test had already landed on main. Temporary backports duplicated those changes and caused conflicts on six branches. I reverted those backports, verified each restored branch tree equaled its original tree, and checked that GitHub marked all six branches mergeable. [Inspector test fix](https://github.com/BuilderIO/agent-native/pull/10178) · [Boolean-subtract test fix](https://github.com/BuilderIO/agent-native/pull/10152)

- Resolved the #10068 conflict with main's merged layer-distribution implementation. The remaining PR diff contains the independent browser regression covering persisted positions and undo, and its changelog. GitHub reported the new head mergeable. [Merged implementation](https://github.com/BuilderIO/agent-native/pull/10179)

| Pull request | Verified head | Required checks |
| --- | --- | --- |
| [#10068](https://github.com/BuilderIO/agent-native/pull/10068) | `daeb032765c40b1fb795bfbb9a2461ae87463bc4` | [3 passed, 7 skipped](https://github.com/BuilderIO/agent-native/actions/runs/46451553655) |
| [#10069](https://github.com/BuilderIO/agent-native/pull/10069) | `ca1c95ba017ffab076b67833d191e5cca40db96f` | [3 passed, 7 skipped](https://github.com/BuilderIO/agent-native/actions/runs/46448859985) |
| [#10079](https://github.com/BuilderIO/agent-native/pull/10079) | `88c07a5df8d371f8fc8efae54f33ed758c36926c` | [10 passed, 0 skipped](https://github.com/BuilderIO/agent-native/actions/runs/46223488044) |
| [#10096](https://github.com/BuilderIO/agent-native/pull/10096) | `f5a5d662c01b13853b4e174247ba3f048e1fc049` | [3 passed, 7 skipped](https://github.com/BuilderIO/agent-native/actions/runs/46447406789) |
| [#10133](https://github.com/BuilderIO/agent-native/pull/10133) | `51719a85577e1844c968378ead946d97380fc18b` | [CI running](https://github.com/BuilderIO/agent-native/actions/runs/46453279385) |
| [#10138](https://github.com/BuilderIO/agent-native/pull/10138) | `5eb004205bf6bc11d44f381a1aa568c320a00040` | [3 passed, 7 skipped](https://github.com/BuilderIO/agent-native/actions/runs/46448775853) |
| [#10143](https://github.com/BuilderIO/agent-native/pull/10143) | `0d02f4cd690d9f371b0c3f0c7d29c10233ff97e5` | [Fast tests failed after a selection-notification burst](https://github.com/BuilderIO/agent-native/actions/runs/46448789223) |
| [#10168](https://github.com/BuilderIO/agent-native/pull/10168) | `40c35a6199668ac70a762693558d08724fcf82e7` | [3 passed, 7 skipped](https://github.com/BuilderIO/agent-native/actions/runs/46448756173) |
| [#10169](https://github.com/BuilderIO/agent-native/pull/10169) | `032b531fc77c1eb1f1b3facfa0a3791e4cfeb5ca` | [3 passed, 7 skipped on retry](https://github.com/BuilderIO/agent-native/actions/runs/46448763170/attempts/2) |
| [#10172](https://github.com/BuilderIO/agent-native/pull/10172) | `76a5838ff4d289a0913fc57cd6b6da8f9529f3ee` | [3 passed, 7 skipped](https://github.com/BuilderIO/agent-native/actions/runs/46448736618) |
| [#10177](https://github.com/BuilderIO/agent-native/pull/10177) | `d1d4b12b1c8e18a861ea82eb8ba1569a597471c4` | [3 passed, 7 skipped](https://github.com/BuilderIO/agent-native/actions/runs/46448712691) |

The canvas owner resolved the #10133 conflict and verified 478 focused tests for pointer gestures, selection geometry, the bridge guard and canvas math. GitHub reported the exact new head mergeable and browser CI queued. [Browser run](https://github.com/BuilderIO/agent-native/actions/runs/46453278888)

## Open items

- The initial audit found failed required checks on 61 third-party PRs. Their exact heads, failed jobs and links are in the inventory. Examples include a compiler strictness guard feeding Build on [#10171](https://github.com/BuilderIO/agent-native/actions/runs/46417986494/job/141846362294), application assertions failing Fast tests on [#10154](https://github.com/BuilderIO/agent-native/actions/runs/46346044298/job/141609669106), and Lint & format on [#10197](https://github.com/BuilderIO/agent-native/actions/runs/46445369544/job/141942309758).
- The Shawn-owned draft #9865 failed a Content shared-sync assertion inside Fast tests. The test recorded two `flush-request-recovery-page` calls before the wildcard event and expected zero. The existing workflow's second attempt remains red. [Failed job](https://github.com/BuilderIO/agent-native/actions/runs/46076021111/job/140773063662)
- A repeated auxiliary Design diagnostic records 117–126 bridge calls against a budget of 115 on several earlier heads. The open duplicate-write fix is a candidate to validate against those heads. [#10067](https://github.com/BuilderIO/agent-native/pull/10067)
- The #10066 editor bridge conflict remains. Two earlier test-only conflicts on #10170 and #10097 overlap validations that already landed on main. [#10066](https://github.com/BuilderIO/agent-native/pull/10066) · [#10170](https://github.com/BuilderIO/agent-native/pull/10170) · [#10097](https://github.com/BuilderIO/agent-native/pull/10097)

- Fresh CI on #10143 produced 157 element-selection notifications where the bridge suite expected two. The affected test echoes host selections and is unchanged in that PR. The exact CI bridge fixture emitted two notifications in a normal local Chromium control. Holding both host replies and then delivering them together emitted 34 alternating notifications in 150 ms. [Failed lane](https://github.com/BuilderIO/agent-native/actions/runs/46448789223/job/141957187564)
- Fresh CI on #10169 timed out in a project-title browser setup hook after 60 seconds. The PR changes the file deletion action and the same lane passed on #10172. A single scoped retry passed on the unchanged #10169 head. [Failed lane](https://github.com/BuilderIO/agent-native/actions/runs/46448763170/job/141955894795) · [Passing comparison](https://github.com/BuilderIO/agent-native/actions/runs/46448736618/job/141955544366)

Nine Fixer follow-up heads now satisfy every required check. The follow-up heads listed above still require review. Required check status reflects the latest recorded observation. Auxiliary checks can continue after the required checks have settled.
