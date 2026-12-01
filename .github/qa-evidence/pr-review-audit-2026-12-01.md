# Open pull request review audit

December 1, 2026. The paginated GitHub snapshot found **211 open PRs**, including **47 Shawn-authored**. GitHub recorded **62 approvals**, **143 review-required decisions** and **six change requests**. Fourteen PRs were conflicting in the initial snapshot, including six Shawn-authored.

I checked the discussion timeline and review threads for every listed PR. All 47 Shawn-authored PRs had zero unresolved inline threads. There were **234 non-outdated unresolved threads on 62 third-party PRs** and 23 additional outdated unresolved threads. The six formal change requests are on third-party PRs.

## Verified branch repairs

All seven repaired heads satisfied every required check at 01:40 UTC. Build, Fast tests and Lint & format passed on all seven. The remaining seven required jobs skipped under their workflow conditions. GitHub later recorded #10097 and #10183 as merged. The other five heads remained open and mergeable at the final check. Some auxiliary Design diagnostics were still running.

| PR | Exact head | GitHub review | Focused verification | Required checks |
| --- | --- | --- | --- | --- |
| [#10064](https://github.com/BuilderIO/agent-native/pull/10064) | `5234b7de523096d7a6baaa3e3640993d7585fde5` | REVIEW_REQUIRED | 24 checkpoint database tests | [3 passed, 7 skipped](https://github.com/BuilderIO/agent-native/actions/runs/46553485617) |
| [#10066](https://github.com/BuilderIO/agent-native/pull/10066) | `027549c9c305243470e050e2bd4a8c13c67743e9` | REVIEW_REQUIRED | 6 Chromium bridge tests | [3 passed, 7 skipped](https://github.com/BuilderIO/agent-native/actions/runs/46553497179) |
| [#10097](https://github.com/BuilderIO/agent-native/pull/10097) | `414097d30da04c5d7b861e4319dedef7953e5303` | APPROVED | Format and Playwright collection | [3 passed, 7 skipped](https://github.com/BuilderIO/agent-native/actions/runs/46552814772) |
| [#10170](https://github.com/BuilderIO/agent-native/pull/10170) | `e99565da117503ad27577b68e56a65de96cef0bf` | APPROVED | Format and Playwright collection | [3 passed, 7 skipped](https://github.com/BuilderIO/agent-native/actions/runs/46552808086) |
| [#10183](https://github.com/BuilderIO/agent-native/pull/10183) | `6cfa22a5ca859d0dc6262d0c946d8ebf76874ab3` | APPROVED | 15 shader-fill tests, including deep nesting and Unicode offsets | [3 passed, 7 skipped](https://github.com/BuilderIO/agent-native/actions/runs/46553376944) |
| [#10185](https://github.com/BuilderIO/agent-native/pull/10185) | `3810e2aa28b4aba18b2e971aa902aa107440f5f6` | REVIEW_REQUIRED | 315 code-layer tests, including projection caching and retention | [3 passed, 7 skipped](https://github.com/BuilderIO/agent-native/actions/runs/46553376228) |
| [#10202](https://github.com/BuilderIO/agent-native/pull/10202) | `a75a7d87ee5614ab2ba40d37c5db4b5ba1fe8a46` | REVIEW_REQUIRED | Two identical bridge generations and five path-only replacements | [3 passed, 7 skipped](https://github.com/BuilderIO/agent-native/actions/runs/46552955095) |


Steve flagged the workspace paths in #10202's generated editor bridge. The repository generator replaced all five with portable relative paths and reproduced the same file on a second run. The correction touched one generated file. [Original feedback](https://github.com/BuilderIO/agent-native/pull/10202#issuecomment-7295764359) · [Disposition](https://github.com/BuilderIO/agent-native/pull/10202#issuecomment-7297460498)

Steve's conflict reports led to four branch repairs. [#10064](https://github.com/BuilderIO/agent-native/pull/10064#issuecomment-7295858796) · [#10066](https://github.com/BuilderIO/agent-native/pull/10066#issuecomment-7295858206) · [#10097](https://github.com/BuilderIO/agent-native/pull/10097#issuecomment-7295855198) · [#10170](https://github.com/BuilderIO/agent-native/pull/10170#issuecomment-7295815053)

GitHub recorded merge commits for [#10097](https://github.com/BuilderIO/agent-native/commit/c0671966fd8f070888680b615ee15175c4de064d) and [#10183](https://github.com/BuilderIO/agent-native/commit/8d5db7680d414eb528638712a2cccc58e248e60d). The Fixer recorded the merges from GitHub.

## Steve's reported failures

The table reflects failures on the heads carrying the original reports. Several heads have since been updated and are running new CI.

| Failure | Evidence | Existing follow-up |
| --- | --- | --- |
| Inspector framework-request budget | 117–124 requests against 115 over 20 edits. The separate application-state GET limit is 15. [#10064 job](https://github.com/BuilderIO/agent-native/actions/runs/46209057151/job/141178750637) · [#10066 job](https://github.com/BuilderIO/agent-native/actions/runs/46212067587/job/141188065040) · [#10073 job](https://github.com/BuilderIO/agent-native/actions/runs/46217687221/job/141205779224) · [#10081 job](https://github.com/BuilderIO/agent-native/actions/runs/46219568109/job/141211389260) · [#10090 job](https://github.com/BuilderIO/agent-native/actions/runs/46224789135/job/141227629091) · [#10092 job](https://github.com/BuilderIO/agent-native/actions/runs/46226167545/job/141231913348) | [#10067](https://github.com/BuilderIO/agent-native/pull/10067) identified 13–14 duplicate passive context writes where the staging ID changed and passed at 100, 100 and 99 total requests. [Exact assertion](https://github.com/BuilderIO/agent-native/blob/8a3024126ad5d20e310682be4252e7ebba531536/templates/design/e2e/interaction-numeric-save.spec.ts#L112-L144) · [Control runs](https://github.com/BuilderIO/agent-native/actions/runs/46210595807/job/141183211939) |
| Runtime refresh budget | [#10081 job](https://github.com/BuilderIO/agent-native/actions/runs/46219568110/job/141211051649) | The runtime job reports `visibleRefreshes` over budget. |
| URL-backed drag and style delivery | 403–427 ms against 400 ms on both attempts. [#10125 job](https://github.com/BuilderIO/agent-native/actions/runs/46321795660/job/141531768121) · [#10159 job](https://github.com/BuilderIO/agent-native/actions/runs/46360008732/job/141653349099) | Shared diagnostic on both heads. |
| Delayed image upload fixture | Route fulfilled after teardown. [#10087 job](https://github.com/BuilderIO/agent-native/actions/runs/46223510618/job/141223587927) · [#10143 job](https://github.com/BuilderIO/agent-native/actions/runs/46448789223/job/141954249356) | [#10084](https://github.com/BuilderIO/agent-native/pull/10084) waits for pending handlers and passed five fresh signed-in runs. [Proof](https://github.com/BuilderIO/agent-native/actions/runs/46221699774/job/141217626323) |
| Early text interaction | [#10062 job](https://github.com/BuilderIO/agent-native/actions/runs/46206993740/job/141172214096) for Escape and [#10091 job](https://github.com/BuilderIO/agent-native/actions/runs/46226093921/job/141231796497) for click-out. | [#10066](https://github.com/BuilderIO/agent-native/pull/10066) verifies buffered text activation and Escape on its updated head. The two full-editor paths still need fresh diagnostics. |
| Selection echo loop | Fast tests on #10143 received 157 notifications when it expected two. [#10143 job](https://github.com/BuilderIO/agent-native/actions/runs/46448789223/job/141957187564) | [#10202](https://github.com/BuilderIO/agent-native/pull/10202) guards stale replies. #10143 changes deletion only. Its exact bridge, its delayed-upload fixture and current main lack the corresponding fixes, which are tracked on #10202 and #10084. |


## Formal change requests

| PR | Author | Current review request |
| --- | --- | --- |
| [#9524](https://github.com/BuilderIO/agent-native/pull/9524) | builder-factory | [liamdebeasi](https://github.com/BuilderIO/agent-native/pull/9524#pullrequestreview-6025845771) |
| [#9500](https://github.com/BuilderIO/agent-native/pull/9500) | builder-factory | [enzoames](https://github.com/BuilderIO/agent-native/pull/9500#pullrequestreview-5998861582) |
| [#9201](https://github.com/BuilderIO/agent-native/pull/9201) | builder-factory | [liamdebeasi](https://github.com/BuilderIO/agent-native/pull/9201#pullrequestreview-6042403098) |
| [#8856](https://github.com/BuilderIO/agent-native/pull/8856) | builder-factory | [liamdebeasi](https://github.com/BuilderIO/agent-native/pull/8856#pullrequestreview-5898507373) |
| [#8835](https://github.com/BuilderIO/agent-native/pull/8835) | builder-factory | [liamdebeasi](https://github.com/BuilderIO/agent-native/pull/8835#pullrequestreview-5848861483) |
| [#8579](https://github.com/BuilderIO/agent-native/pull/8579) | builderio-bot | [liamdebeasi](https://github.com/BuilderIO/agent-native/pull/8579#pullrequestreview-5922278831) |


## Factory handoffs

The latest substantive Factory note reported a stop on 36 third-party PRs. These are recorded messages. Current checks and branch state may have moved since the note.

| PR | Author | Factory note | Fleet thread |
| --- | --- | --- | --- |
| [#9791](https://github.com/BuilderIO/agent-native/pull/9791) | builder-factory | [2026-11-28](https://github.com/BuilderIO/agent-native/pull/9791#issuecomment-7234790756) | — |
| [#9790](https://github.com/BuilderIO/agent-native/pull/9790) | builder-factory | [2026-11-28](https://github.com/BuilderIO/agent-native/pull/9790#issuecomment-7234625219) | — |
| [#9786](https://github.com/BuilderIO/agent-native/pull/9786) | builder-factory | [2026-11-28](https://github.com/BuilderIO/agent-native/pull/9786#issuecomment-7234390873) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/2195) |
| [#9767](https://github.com/BuilderIO/agent-native/pull/9767) | builder-factory | [2026-11-24](https://github.com/BuilderIO/agent-native/pull/9767#issuecomment-7128773222) | — |
| [#9751](https://github.com/BuilderIO/agent-native/pull/9751) | builder-factory | [2026-11-24](https://github.com/BuilderIO/agent-native/pull/9751#issuecomment-7122224919) | — |
| [#9677](https://github.com/BuilderIO/agent-native/pull/9677) | builder-factory | [2026-11-23](https://github.com/BuilderIO/agent-native/pull/9677#issuecomment-7091022065) | — |
| [#9676](https://github.com/BuilderIO/agent-native/pull/9676) | builder-factory | [2026-11-23](https://github.com/BuilderIO/agent-native/pull/9676#issuecomment-7110474638) | — |
| [#9667](https://github.com/BuilderIO/agent-native/pull/9667) | builder-factory | [2026-11-22](https://github.com/BuilderIO/agent-native/pull/9667#issuecomment-7084691820) | — |
| [#9583](https://github.com/BuilderIO/agent-native/pull/9583) | builder-factory | [2026-11-20](https://github.com/BuilderIO/agent-native/pull/9583#issuecomment-7052784170) | — |
| [#9532](https://github.com/BuilderIO/agent-native/pull/9532) | builder-factory | [2026-11-20](https://github.com/BuilderIO/agent-native/pull/9532#issuecomment-7035228657) | — |
| [#9529](https://github.com/BuilderIO/agent-native/pull/9529) | builder-factory | [2026-11-20](https://github.com/BuilderIO/agent-native/pull/9529#issuecomment-7033794172) | — |
| [#9524](https://github.com/BuilderIO/agent-native/pull/9524) | builder-factory | [2026-11-20](https://github.com/BuilderIO/agent-native/pull/9524#issuecomment-7029237744) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/2190) |
| [#9500](https://github.com/BuilderIO/agent-native/pull/9500) | builder-factory | [2026-11-20](https://github.com/BuilderIO/agent-native/pull/9500#issuecomment-7050348312) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/2152) |
| [#9383](https://github.com/BuilderIO/agent-native/pull/9383) | builder-factory | [2026-11-19](https://github.com/BuilderIO/agent-native/pull/9383#issuecomment-6996010531) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/2170) |
| [#9343](https://github.com/BuilderIO/agent-native/pull/9343) | builder-factory | [2026-11-18](https://github.com/BuilderIO/agent-native/pull/9343#issuecomment-6965257374) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/2149) |
| [#9327](https://github.com/BuilderIO/agent-native/pull/9327) | builder-factory | [2026-11-17](https://github.com/BuilderIO/agent-native/pull/9327#issuecomment-6956161318) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/2142) |
| [#9307](https://github.com/BuilderIO/agent-native/pull/9307) | builder-factory | [2026-11-19](https://github.com/BuilderIO/agent-native/pull/9307#issuecomment-6997845442) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/2137) |
| [#9302](https://github.com/BuilderIO/agent-native/pull/9302) | builder-factory | [2026-11-19](https://github.com/BuilderIO/agent-native/pull/9302#issuecomment-7006363884) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/2134) |
| [#9269](https://github.com/BuilderIO/agent-native/pull/9269) | builder-factory | [2026-11-19](https://github.com/BuilderIO/agent-native/pull/9269#issuecomment-6999674849) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/2121) |
| [#9201](https://github.com/BuilderIO/agent-native/pull/9201) | builder-factory | [2026-11-24](https://github.com/BuilderIO/agent-native/pull/9201#issuecomment-7122359188) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/2087) |
| [#9146](https://github.com/BuilderIO/agent-native/pull/9146) | builder-factory | [2026-11-14](https://github.com/BuilderIO/agent-native/pull/9146#issuecomment-6869156774) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1937) |
| [#9144](https://github.com/BuilderIO/agent-native/pull/9144) | builder-factory | [2026-11-16](https://github.com/BuilderIO/agent-native/pull/9144#issuecomment-6922310381) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1934) |
| [#8926](https://github.com/BuilderIO/agent-native/pull/8926) | builder-factory | [2026-11-19](https://github.com/BuilderIO/agent-native/pull/8926#issuecomment-6998532721) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1911) |
| [#8919](https://github.com/BuilderIO/agent-native/pull/8919) | builder-factory | [2026-11-13](https://github.com/BuilderIO/agent-native/pull/8919#issuecomment-6864600309) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1890) |
| [#8869](https://github.com/BuilderIO/agent-native/pull/8869) | builder-factory | [2026-11-19](https://github.com/BuilderIO/agent-native/pull/8869#issuecomment-6999284225) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1862) |
| [#8856](https://github.com/BuilderIO/agent-native/pull/8856) | builder-factory | [2026-11-16](https://github.com/BuilderIO/agent-native/pull/8856#issuecomment-6921219174) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1812) |
| [#8851](https://github.com/BuilderIO/agent-native/pull/8851) | builder-factory | [2026-11-19](https://github.com/BuilderIO/agent-native/pull/8851#issuecomment-6996836357) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1858) |
| [#8835](https://github.com/BuilderIO/agent-native/pull/8835) | builder-factory | [2026-11-19](https://github.com/BuilderIO/agent-native/pull/8835#issuecomment-6999074886) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1826) |
| [#8807](https://github.com/BuilderIO/agent-native/pull/8807) | app/builder-io-integration | [2026-11-06](https://github.com/BuilderIO/agent-native/pull/8807#issuecomment-6693792391) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1815) |
| [#8798](https://github.com/BuilderIO/agent-native/pull/8798) | app/builder-io-integration | [2026-11-07](https://github.com/BuilderIO/agent-native/pull/8798#issuecomment-6708916721) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1802) |
| [#8780](https://github.com/BuilderIO/agent-native/pull/8780) | app/builder-io-integration | [2026-11-11](https://github.com/BuilderIO/agent-native/pull/8780#issuecomment-6789470791) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1782) |
| [#8746](https://github.com/BuilderIO/agent-native/pull/8746) | builder-factory | [2026-11-19](https://github.com/BuilderIO/agent-native/pull/8746#issuecomment-6998261995) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1388) |
| [#8590](https://github.com/BuilderIO/agent-native/pull/8590) | builderio-bot | [2026-11-19](https://github.com/BuilderIO/agent-native/pull/8590#issuecomment-6997832574) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1592) |
| [#8579](https://github.com/BuilderIO/agent-native/pull/8579) | builderio-bot | [2026-11-19](https://github.com/BuilderIO/agent-native/pull/8579#issuecomment-6998669887) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1586) |
| [#8575](https://github.com/BuilderIO/agent-native/pull/8575) | builderio-bot | [2026-11-19](https://github.com/BuilderIO/agent-native/pull/8575#issuecomment-6998522016) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1578) |
| [#8562](https://github.com/BuilderIO/agent-native/pull/8562) | builderio-bot | [2026-11-19](https://github.com/BuilderIO/agent-native/pull/8562#issuecomment-6999166474) | [Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/1571) |


## Open inline review threads

These threads were open and non-outdated at review time. Each link goes directly to its discussion.

| PR | Reviewer | Discussion |
| --- | --- | --- |
| [#10197](https://github.com/BuilderIO/agent-native/pull/10197) | copilot-pull-request-reviewer | [Open thread](https://github.com/BuilderIO/agent-native/pull/10197#discussion_r4741596952) |
| [#10197](https://github.com/BuilderIO/agent-native/pull/10197) | copilot-pull-request-reviewer | [Open thread](https://github.com/BuilderIO/agent-native/pull/10197#discussion_r4741597023) |
| [#9814](https://github.com/BuilderIO/agent-native/pull/9814) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9814#discussion_r4687418733) |
| [#9767](https://github.com/BuilderIO/agent-native/pull/9767) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9767#discussion_r4677527678) |
| [#9767](https://github.com/BuilderIO/agent-native/pull/9767) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9767#discussion_r4678526588) |
| [#9688](https://github.com/BuilderIO/agent-native/pull/9688) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9688#discussion_r4667429819) |
| [#9677](https://github.com/BuilderIO/agent-native/pull/9677) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9677#discussion_r4661145159) |
| [#9677](https://github.com/BuilderIO/agent-native/pull/9677) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9677#discussion_r4661469690) |
| [#9677](https://github.com/BuilderIO/agent-native/pull/9677) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9677#discussion_r4661555652) |
| [#9676](https://github.com/BuilderIO/agent-native/pull/9676) | liamdebeasi | [Open thread](https://github.com/BuilderIO/agent-native/pull/9676#discussion_r4669123732) |
| [#9532](https://github.com/BuilderIO/agent-native/pull/9532) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9532#discussion_r4640261515) |
| [#9532](https://github.com/BuilderIO/agent-native/pull/9532) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9532#discussion_r4640261525) |
| [#9532](https://github.com/BuilderIO/agent-native/pull/9532) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9532#discussion_r4640476333) |
| [#9532](https://github.com/BuilderIO/agent-native/pull/9532) | greptile-apps | [Open thread](https://github.com/BuilderIO/agent-native/pull/9532#discussion_r4664317624) |
| [#9532](https://github.com/BuilderIO/agent-native/pull/9532) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9532#discussion_r4664673024) |
| [#9532](https://github.com/BuilderIO/agent-native/pull/9532) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9532#discussion_r4664833736) |
| [#9529](https://github.com/BuilderIO/agent-native/pull/9529) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9529#discussion_r4670137272) |
| [#9524](https://github.com/BuilderIO/agent-native/pull/9524) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9524#discussion_r4637891555) |
| [#9524](https://github.com/BuilderIO/agent-native/pull/9524) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9524#discussion_r4644462976) |
| [#9524](https://github.com/BuilderIO/agent-native/pull/9524) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9524#discussion_r4644749976) |
| [#9524](https://github.com/BuilderIO/agent-native/pull/9524) | greptile-apps | [Open thread](https://github.com/BuilderIO/agent-native/pull/9524#discussion_r4668068599) |
| [#9524](https://github.com/BuilderIO/agent-native/pull/9524) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9524#discussion_r4668141235) |
| [#9524](https://github.com/BuilderIO/agent-native/pull/9524) | liamdebeasi | [Open thread](https://github.com/BuilderIO/agent-native/pull/9524#discussion_r4669112318) |
| [#9524](https://github.com/BuilderIO/agent-native/pull/9524) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9524#discussion_r4669569952) |
| [#9500](https://github.com/BuilderIO/agent-native/pull/9500) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9500#discussion_r4668708556) |
| [#9399](https://github.com/BuilderIO/agent-native/pull/9399) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9399#discussion_r4622855574) |
| [#9399](https://github.com/BuilderIO/agent-native/pull/9399) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9399#discussion_r4623543659) |
| [#9399](https://github.com/BuilderIO/agent-native/pull/9399) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9399#discussion_r4623543666) |
| [#9399](https://github.com/BuilderIO/agent-native/pull/9399) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9399#discussion_r4623543670) |
| [#9399](https://github.com/BuilderIO/agent-native/pull/9399) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9399#discussion_r4643022619) |
| [#9383](https://github.com/BuilderIO/agent-native/pull/9383) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9383#discussion_r4622675515) |
| [#9383](https://github.com/BuilderIO/agent-native/pull/9383) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9383#discussion_r4682936379) |
| [#9318](https://github.com/BuilderIO/agent-native/pull/9318) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9318#discussion_r4623360899) |
| [#9302](https://github.com/BuilderIO/agent-native/pull/9302) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9302#discussion_r4627076582) |
| [#9302](https://github.com/BuilderIO/agent-native/pull/9302) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9302#discussion_r4628406185) |
| [#9269](https://github.com/BuilderIO/agent-native/pull/9269) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9269#discussion_r4643548067) |
| [#9269](https://github.com/BuilderIO/agent-native/pull/9269) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9269#discussion_r4655130348) |
| [#9170](https://github.com/BuilderIO/agent-native/pull/9170) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9170#discussion_r4580940744) |
| [#9159](https://github.com/BuilderIO/agent-native/pull/9159) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9159#discussion_r4572693668) |
| [#9159](https://github.com/BuilderIO/agent-native/pull/9159) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9159#discussion_r4572693669) |
| [#9159](https://github.com/BuilderIO/agent-native/pull/9159) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9159#discussion_r4572693671) |
| [#9159](https://github.com/BuilderIO/agent-native/pull/9159) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9159#discussion_r4572693675) |
| [#9159](https://github.com/BuilderIO/agent-native/pull/9159) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9159#discussion_r4572693679) |
| [#9159](https://github.com/BuilderIO/agent-native/pull/9159) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9159#discussion_r4572693681) |
| [#9159](https://github.com/BuilderIO/agent-native/pull/9159) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9159#discussion_r4572693684) |
| [#9159](https://github.com/BuilderIO/agent-native/pull/9159) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9159#discussion_r4572693688) |
| [#9158](https://github.com/BuilderIO/agent-native/pull/9158) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9158#discussion_r4580976803) |
| [#9158](https://github.com/BuilderIO/agent-native/pull/9158) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9158#discussion_r4580976807) |
| [#9158](https://github.com/BuilderIO/agent-native/pull/9158) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9158#discussion_r4580976810) |
| [#9158](https://github.com/BuilderIO/agent-native/pull/9158) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9158#discussion_r4580976815) |
| [#9158](https://github.com/BuilderIO/agent-native/pull/9158) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9158#discussion_r4580976819) |
| [#9158](https://github.com/BuilderIO/agent-native/pull/9158) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9158#discussion_r4580976822) |
| [#9158](https://github.com/BuilderIO/agent-native/pull/9158) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9158#discussion_r4580976824) |
| [#9146](https://github.com/BuilderIO/agent-native/pull/9146) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9146#discussion_r4570220206) |
| [#9146](https://github.com/BuilderIO/agent-native/pull/9146) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9146#discussion_r4570220218) |
| [#9146](https://github.com/BuilderIO/agent-native/pull/9146) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9146#discussion_r4570220225) |
| [#9146](https://github.com/BuilderIO/agent-native/pull/9146) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9146#discussion_r4570326959) |
| [#9146](https://github.com/BuilderIO/agent-native/pull/9146) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9146#discussion_r4570385630) |
| [#9146](https://github.com/BuilderIO/agent-native/pull/9146) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9146#discussion_r4570385640) |
| [#9146](https://github.com/BuilderIO/agent-native/pull/9146) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9146#discussion_r4570538456) |
| [#9146](https://github.com/BuilderIO/agent-native/pull/9146) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9146#discussion_r4570538464) |
| [#9146](https://github.com/BuilderIO/agent-native/pull/9146) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9146#discussion_r4570538471) |
| [#9146](https://github.com/BuilderIO/agent-native/pull/9146) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9146#discussion_r4570538480) |
| [#9146](https://github.com/BuilderIO/agent-native/pull/9146) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9146#discussion_r4624029926) |
| [#9144](https://github.com/BuilderIO/agent-native/pull/9144) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9144#discussion_r4623062612) |
| [#9072](https://github.com/BuilderIO/agent-native/pull/9072) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9072#discussion_r4541673474) |
| [#9072](https://github.com/BuilderIO/agent-native/pull/9072) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9072#discussion_r4541673484) |
| [#9072](https://github.com/BuilderIO/agent-native/pull/9072) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9072#discussion_r4541673492) |
| [#9072](https://github.com/BuilderIO/agent-native/pull/9072) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9072#discussion_r4541673497) |
| [#9072](https://github.com/BuilderIO/agent-native/pull/9072) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9072#discussion_r4541673507) |
| [#9069](https://github.com/BuilderIO/agent-native/pull/9069) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9069#discussion_r4540113599) |
| [#9069](https://github.com/BuilderIO/agent-native/pull/9069) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9069#discussion_r4540113622) |
| [#9069](https://github.com/BuilderIO/agent-native/pull/9069) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9069#discussion_r4540113635) |
| [#9069](https://github.com/BuilderIO/agent-native/pull/9069) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9069#discussion_r4540113642) |
| [#9069](https://github.com/BuilderIO/agent-native/pull/9069) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9069#discussion_r4540113659) |
| [#9062](https://github.com/BuilderIO/agent-native/pull/9062) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9062#discussion_r4538056293) |
| [#9062](https://github.com/BuilderIO/agent-native/pull/9062) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9062#discussion_r4538119550) |
| [#9062](https://github.com/BuilderIO/agent-native/pull/9062) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9062#discussion_r4538119561) |
| [#9062](https://github.com/BuilderIO/agent-native/pull/9062) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9062#discussion_r4538119572) |
| [#9062](https://github.com/BuilderIO/agent-native/pull/9062) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9062#discussion_r4575295954) |
| [#9061](https://github.com/BuilderIO/agent-native/pull/9061) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9061#discussion_r4538011584) |
| [#9061](https://github.com/BuilderIO/agent-native/pull/9061) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9061#discussion_r4538011592) |
| [#9061](https://github.com/BuilderIO/agent-native/pull/9061) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9061#discussion_r4538011605) |
| [#9057](https://github.com/BuilderIO/agent-native/pull/9057) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9057#discussion_r4536906364) |
| [#9041](https://github.com/BuilderIO/agent-native/pull/9041) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9041#discussion_r4581855913) |
| [#9041](https://github.com/BuilderIO/agent-native/pull/9041) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9041#discussion_r4597249129) |
| [#9028](https://github.com/BuilderIO/agent-native/pull/9028) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9028#discussion_r4536429918) |
| [#9028](https://github.com/BuilderIO/agent-native/pull/9028) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9028#discussion_r4536429924) |
| [#9014](https://github.com/BuilderIO/agent-native/pull/9014) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9014#discussion_r4574114122) |
| [#9014](https://github.com/BuilderIO/agent-native/pull/9014) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/9014#discussion_r4574114124) |
| [#8967](https://github.com/BuilderIO/agent-native/pull/8967) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8967#discussion_r4507016656) |
| [#8967](https://github.com/BuilderIO/agent-native/pull/8967) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8967#discussion_r4575321097) |
| [#8967](https://github.com/BuilderIO/agent-native/pull/8967) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8967#discussion_r4575321101) |
| [#8967](https://github.com/BuilderIO/agent-native/pull/8967) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8967#discussion_r4575321107) |
| [#8967](https://github.com/BuilderIO/agent-native/pull/8967) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8967#discussion_r4575321110) |
| [#8967](https://github.com/BuilderIO/agent-native/pull/8967) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8967#discussion_r4575321111) |
| [#8967](https://github.com/BuilderIO/agent-native/pull/8967) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8967#discussion_r4575321113) |
| [#8967](https://github.com/BuilderIO/agent-native/pull/8967) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8967#discussion_r4575321116) |
| [#8966](https://github.com/BuilderIO/agent-native/pull/8966) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8966#discussion_r4575212152) |
| [#8966](https://github.com/BuilderIO/agent-native/pull/8966) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8966#discussion_r4575212159) |
| [#8940](https://github.com/BuilderIO/agent-native/pull/8940) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8940#discussion_r4504588567) |
| [#8940](https://github.com/BuilderIO/agent-native/pull/8940) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8940#discussion_r4504588570) |
| [#8926](https://github.com/BuilderIO/agent-native/pull/8926) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8926#discussion_r4591038008) |
| [#8926](https://github.com/BuilderIO/agent-native/pull/8926) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8926#discussion_r4591462935) |
| [#8926](https://github.com/BuilderIO/agent-native/pull/8926) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8926#discussion_r4632772276) |
| [#8909](https://github.com/BuilderIO/agent-native/pull/8909) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8909#discussion_r4583062406) |
| [#8909](https://github.com/BuilderIO/agent-native/pull/8909) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8909#discussion_r4583062413) |
| [#8909](https://github.com/BuilderIO/agent-native/pull/8909) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8909#discussion_r4583062418) |
| [#8869](https://github.com/BuilderIO/agent-native/pull/8869) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8869#discussion_r4499071205) |
| [#8869](https://github.com/BuilderIO/agent-native/pull/8869) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8869#discussion_r4499339924) |
| [#8869](https://github.com/BuilderIO/agent-native/pull/8869) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8869#discussion_r4623106922) |
| [#8869](https://github.com/BuilderIO/agent-native/pull/8869) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8869#discussion_r4623106937) |
| [#8869](https://github.com/BuilderIO/agent-native/pull/8869) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8869#discussion_r4623106948) |
| [#8869](https://github.com/BuilderIO/agent-native/pull/8869) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8869#discussion_r4623258786) |
| [#8869](https://github.com/BuilderIO/agent-native/pull/8869) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8869#discussion_r4623258799) |
| [#8869](https://github.com/BuilderIO/agent-native/pull/8869) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8869#discussion_r4623562515) |
| [#8869](https://github.com/BuilderIO/agent-native/pull/8869) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8869#discussion_r4623562519) |
| [#8869](https://github.com/BuilderIO/agent-native/pull/8869) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8869#discussion_r4624069831) |
| [#8869](https://github.com/BuilderIO/agent-native/pull/8869) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8869#discussion_r4624069846) |
| [#8856](https://github.com/BuilderIO/agent-native/pull/8856) | liamdebeasi | [Open thread](https://github.com/BuilderIO/agent-native/pull/8856#discussion_r4569021022) |
| [#8851](https://github.com/BuilderIO/agent-native/pull/8851) | samijaber | [Open thread](https://github.com/BuilderIO/agent-native/pull/8851#discussion_r4647137083) |
| [#8838](https://github.com/BuilderIO/agent-native/pull/8838) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8838#discussion_r4494492228) |
| [#8835](https://github.com/BuilderIO/agent-native/pull/8835) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8835#discussion_r4495581987) |
| [#8835](https://github.com/BuilderIO/agent-native/pull/8835) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8835#discussion_r4495880431) |
| [#8835](https://github.com/BuilderIO/agent-native/pull/8835) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8835#discussion_r4495880439) |
| [#8835](https://github.com/BuilderIO/agent-native/pull/8835) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8835#discussion_r4495880442) |
| [#8835](https://github.com/BuilderIO/agent-native/pull/8835) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8835#discussion_r4623398464) |
| [#8835](https://github.com/BuilderIO/agent-native/pull/8835) | samijaber | [Open thread](https://github.com/BuilderIO/agent-native/pull/8835#discussion_r4647159147) |
| [#8835](https://github.com/BuilderIO/agent-native/pull/8835) | samijaber | [Open thread](https://github.com/BuilderIO/agent-native/pull/8835#discussion_r4647159159) |
| [#8835](https://github.com/BuilderIO/agent-native/pull/8835) | samijaber | [Open thread](https://github.com/BuilderIO/agent-native/pull/8835#discussion_r4647159176) |
| [#8807](https://github.com/BuilderIO/agent-native/pull/8807) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8807#discussion_r4489707533) |
| [#8807](https://github.com/BuilderIO/agent-native/pull/8807) | liamdebeasi | [Open thread](https://github.com/BuilderIO/agent-native/pull/8807#discussion_r4494804203) |
| [#8807](https://github.com/BuilderIO/agent-native/pull/8807) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8807#discussion_r4496248894) |
| [#8807](https://github.com/BuilderIO/agent-native/pull/8807) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8807#discussion_r4496508831) |
| [#8807](https://github.com/BuilderIO/agent-native/pull/8807) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8807#discussion_r4496508840) |
| [#8807](https://github.com/BuilderIO/agent-native/pull/8807) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8807#discussion_r4496649286) |
| [#8807](https://github.com/BuilderIO/agent-native/pull/8807) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8807#discussion_r4496685452) |
| [#8807](https://github.com/BuilderIO/agent-native/pull/8807) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8807#discussion_r4496685459) |
| [#8807](https://github.com/BuilderIO/agent-native/pull/8807) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8807#discussion_r4623146209) |
| [#8807](https://github.com/BuilderIO/agent-native/pull/8807) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8807#discussion_r4623146218) |
| [#8807](https://github.com/BuilderIO/agent-native/pull/8807) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8807#discussion_r4623146226) |
| [#8807](https://github.com/BuilderIO/agent-native/pull/8807) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8807#discussion_r4623379647) |
| [#8798](https://github.com/BuilderIO/agent-native/pull/8798) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8798#discussion_r4487807375) |
| [#8798](https://github.com/BuilderIO/agent-native/pull/8798) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8798#discussion_r4492664357) |
| [#8780](https://github.com/BuilderIO/agent-native/pull/8780) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8780#discussion_r4487370616) |
| [#8780](https://github.com/BuilderIO/agent-native/pull/8780) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8780#discussion_r4623266020) |
| [#8764](https://github.com/BuilderIO/agent-native/pull/8764) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8764#discussion_r4483966747) |
| [#8764](https://github.com/BuilderIO/agent-native/pull/8764) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8764#discussion_r4483966756) |
| [#8764](https://github.com/BuilderIO/agent-native/pull/8764) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8764#discussion_r4483966768) |
| [#8764](https://github.com/BuilderIO/agent-native/pull/8764) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8764#discussion_r4483966774) |
| [#8764](https://github.com/BuilderIO/agent-native/pull/8764) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8764#discussion_r4483966786) |
| [#8762](https://github.com/BuilderIO/agent-native/pull/8762) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8762#discussion_r4483928159) |
| [#8762](https://github.com/BuilderIO/agent-native/pull/8762) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8762#discussion_r4483928175) |
| [#8746](https://github.com/BuilderIO/agent-native/pull/8746) | liamdebeasi | [Open thread](https://github.com/BuilderIO/agent-native/pull/8746#discussion_r4495177563) |
| [#8746](https://github.com/BuilderIO/agent-native/pull/8746) | liamdebeasi | [Open thread](https://github.com/BuilderIO/agent-native/pull/8746#discussion_r4495185121) |
| [#8746](https://github.com/BuilderIO/agent-native/pull/8746) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8746#discussion_r4623423208) |
| [#8717](https://github.com/BuilderIO/agent-native/pull/8717) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8717#discussion_r4471282556) |
| [#8717](https://github.com/BuilderIO/agent-native/pull/8717) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8717#discussion_r4623116925) |
| [#8696](https://github.com/BuilderIO/agent-native/pull/8696) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8696#discussion_r4467983406) |
| [#8696](https://github.com/BuilderIO/agent-native/pull/8696) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8696#discussion_r4467983415) |
| [#8694](https://github.com/BuilderIO/agent-native/pull/8694) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8694#discussion_r4467988373) |
| [#8694](https://github.com/BuilderIO/agent-native/pull/8694) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8694#discussion_r4467988386) |
| [#8693](https://github.com/BuilderIO/agent-native/pull/8693) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8693#discussion_r4467986873) |
| [#8590](https://github.com/BuilderIO/agent-native/pull/8590) | samijaber | [Open thread](https://github.com/BuilderIO/agent-native/pull/8590#discussion_r4647232058) |
| [#8590](https://github.com/BuilderIO/agent-native/pull/8590) | samijaber | [Open thread](https://github.com/BuilderIO/agent-native/pull/8590#discussion_r4647232084) |
| [#8590](https://github.com/BuilderIO/agent-native/pull/8590) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8590#discussion_r4671234270) |
| [#8590](https://github.com/BuilderIO/agent-native/pull/8590) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8590#discussion_r4682567827) |
| [#8579](https://github.com/BuilderIO/agent-native/pull/8579) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8579#discussion_r4460011234) |
| [#8579](https://github.com/BuilderIO/agent-native/pull/8579) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8579#discussion_r4460011249) |
| [#8579](https://github.com/BuilderIO/agent-native/pull/8579) | liamdebeasi | [Open thread](https://github.com/BuilderIO/agent-native/pull/8579#discussion_r4587481038) |
| [#8579](https://github.com/BuilderIO/agent-native/pull/8579) | liamdebeasi | [Open thread](https://github.com/BuilderIO/agent-native/pull/8579#discussion_r4587481058) |
| [#8579](https://github.com/BuilderIO/agent-native/pull/8579) | liamdebeasi | [Open thread](https://github.com/BuilderIO/agent-native/pull/8579#discussion_r4587481065) |
| [#8579](https://github.com/BuilderIO/agent-native/pull/8579) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8579#discussion_r4623107397) |
| [#8579](https://github.com/BuilderIO/agent-native/pull/8579) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8579#discussion_r4623332876) |
| [#8579](https://github.com/BuilderIO/agent-native/pull/8579) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8579#discussion_r4682589044) |
| [#8575](https://github.com/BuilderIO/agent-native/pull/8575) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8575#discussion_r4481813011) |
| [#8575](https://github.com/BuilderIO/agent-native/pull/8575) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8575#discussion_r4623125439) |
| [#8575](https://github.com/BuilderIO/agent-native/pull/8575) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8575#discussion_r4623125443) |
| [#8566](https://github.com/BuilderIO/agent-native/pull/8566) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8566#discussion_r4446052056) |
| [#8566](https://github.com/BuilderIO/agent-native/pull/8566) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8566#discussion_r4446052066) |
| [#8566](https://github.com/BuilderIO/agent-native/pull/8566) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8566#discussion_r4446052078) |
| [#8566](https://github.com/BuilderIO/agent-native/pull/8566) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8566#discussion_r4446052084) |
| [#8566](https://github.com/BuilderIO/agent-native/pull/8566) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8566#discussion_r4446052097) |
| [#8562](https://github.com/BuilderIO/agent-native/pull/8562) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8562#discussion_r4459919116) |
| [#8562](https://github.com/BuilderIO/agent-native/pull/8562) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8562#discussion_r4460336662) |
| [#8562](https://github.com/BuilderIO/agent-native/pull/8562) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8562#discussion_r4460336673) |
| [#8562](https://github.com/BuilderIO/agent-native/pull/8562) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8562#discussion_r4496010298) |
| [#8562](https://github.com/BuilderIO/agent-native/pull/8562) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8562#discussion_r4496586477) |
| [#8562](https://github.com/BuilderIO/agent-native/pull/8562) | liamdebeasi | [Open thread](https://github.com/BuilderIO/agent-native/pull/8562#discussion_r4529516512) |
| [#8562](https://github.com/BuilderIO/agent-native/pull/8562) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8562#discussion_r4532304293) |
| [#8562](https://github.com/BuilderIO/agent-native/pull/8562) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8562#discussion_r4532535623) |
| [#8559](https://github.com/BuilderIO/agent-native/pull/8559) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8559#discussion_r4623113347) |
| [#8559](https://github.com/BuilderIO/agent-native/pull/8559) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8559#discussion_r4623113357) |
| [#8559](https://github.com/BuilderIO/agent-native/pull/8559) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8559#discussion_r4623336528) |
| [#8487](https://github.com/BuilderIO/agent-native/pull/8487) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8487#discussion_r4428109360) |
| [#8487](https://github.com/BuilderIO/agent-native/pull/8487) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8487#discussion_r4428109368) |
| [#8487](https://github.com/BuilderIO/agent-native/pull/8487) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8487#discussion_r4428109373) |
| [#8468](https://github.com/BuilderIO/agent-native/pull/8468) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8468#discussion_r4426391142) |
| [#8249](https://github.com/BuilderIO/agent-native/pull/8249) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8249#discussion_r4382398993) |
| [#8249](https://github.com/BuilderIO/agent-native/pull/8249) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8249#discussion_r4382399001) |
| [#8241](https://github.com/BuilderIO/agent-native/pull/8241) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8241#discussion_r4380254005) |
| [#8241](https://github.com/BuilderIO/agent-native/pull/8241) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8241#discussion_r4380254015) |
| [#8241](https://github.com/BuilderIO/agent-native/pull/8241) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8241#discussion_r4380254028) |
| [#8241](https://github.com/BuilderIO/agent-native/pull/8241) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/8241#discussion_r4380254036) |
| [#8241](https://github.com/BuilderIO/agent-native/pull/8241) | shawnmcclelland | [Open thread](https://github.com/BuilderIO/agent-native/pull/8241#discussion_r4381466346) |
| [#8241](https://github.com/BuilderIO/agent-native/pull/8241) | shawnmcclelland | [Open thread](https://github.com/BuilderIO/agent-native/pull/8241#discussion_r4381470946) |
| [#8241](https://github.com/BuilderIO/agent-native/pull/8241) | shawnmcclelland | [Open thread](https://github.com/BuilderIO/agent-native/pull/8241#discussion_r4381473285) |
| [#8241](https://github.com/BuilderIO/agent-native/pull/8241) | shawnmcclelland | [Open thread](https://github.com/BuilderIO/agent-native/pull/8241#discussion_r4381477380) |
| [#8241](https://github.com/BuilderIO/agent-native/pull/8241) | shawnmcclelland | [Open thread](https://github.com/BuilderIO/agent-native/pull/8241#discussion_r4381482249) |
| [#8241](https://github.com/BuilderIO/agent-native/pull/8241) | shawnmcclelland | [Open thread](https://github.com/BuilderIO/agent-native/pull/8241#discussion_r4381488813) |
| [#7947](https://github.com/BuilderIO/agent-native/pull/7947) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7947#discussion_r4333543806) |
| [#7947](https://github.com/BuilderIO/agent-native/pull/7947) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7947#discussion_r4333543829) |
| [#7947](https://github.com/BuilderIO/agent-native/pull/7947) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7947#discussion_r4338488378) |
| [#7947](https://github.com/BuilderIO/agent-native/pull/7947) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7947#discussion_r4339849169) |
| [#7947](https://github.com/BuilderIO/agent-native/pull/7947) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7947#discussion_r4339849180) |
| [#7827](https://github.com/BuilderIO/agent-native/pull/7827) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7827#discussion_r4314130666) |
| [#7827](https://github.com/BuilderIO/agent-native/pull/7827) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7827#discussion_r4314130679) |
| [#7827](https://github.com/BuilderIO/agent-native/pull/7827) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7827#discussion_r4314130686) |
| [#7827](https://github.com/BuilderIO/agent-native/pull/7827) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7827#discussion_r4314130692) |
| [#7827](https://github.com/BuilderIO/agent-native/pull/7827) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7827#discussion_r4314130698) |
| [#7827](https://github.com/BuilderIO/agent-native/pull/7827) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7827#discussion_r4314570638) |
| [#7827](https://github.com/BuilderIO/agent-native/pull/7827) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7827#discussion_r4314570664) |
| [#7827](https://github.com/BuilderIO/agent-native/pull/7827) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7827#discussion_r4314570673) |
| [#7827](https://github.com/BuilderIO/agent-native/pull/7827) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7827#discussion_r4325766254) |
| [#7827](https://github.com/BuilderIO/agent-native/pull/7827) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7827#discussion_r4325766260) |
| [#7582](https://github.com/BuilderIO/agent-native/pull/7582) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7582#discussion_r4532768441) |
| [#7582](https://github.com/BuilderIO/agent-native/pull/7582) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7582#discussion_r4545130058) |
| [#7582](https://github.com/BuilderIO/agent-native/pull/7582) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7582#discussion_r4581543277) |
| [#7582](https://github.com/BuilderIO/agent-native/pull/7582) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/7582#discussion_r4581543284) |
| [#5884](https://github.com/BuilderIO/agent-native/pull/5884) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/5884#discussion_r4101695488) |
| [#5884](https://github.com/BuilderIO/agent-native/pull/5884) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/5884#discussion_r4101695499) |
| [#5884](https://github.com/BuilderIO/agent-native/pull/5884) | builder-io-integration | [Open thread](https://github.com/BuilderIO/agent-native/pull/5884#discussion_r4101695509) |
| [#5884](https://github.com/BuilderIO/agent-native/pull/5884) | greptile-apps | [Open thread](https://github.com/BuilderIO/agent-native/pull/5884#discussion_r4101709989) |
| [#5884](https://github.com/BuilderIO/agent-native/pull/5884) | copilot-pull-request-reviewer | [Open thread](https://github.com/BuilderIO/agent-native/pull/5884#discussion_r4101724226) |


## Initial pull request inventory

| PR | Exact head | Author | Mergeability | Review |
| --- | --- | --- | --- | --- |
| [#10232](https://github.com/BuilderIO/agent-native/pull/10232) | `2136cb6d32d5a1f09f588fda230b606b0176b827` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#10231](https://github.com/BuilderIO/agent-native/pull/10231) | `847baea0d7e84d2e5717e2c98438a74a8d39ccb3` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#10230](https://github.com/BuilderIO/agent-native/pull/10230) | `4b8a9d6122a9f3783a8dd3d86752140801bf34b0` | 3mdistal | MERGEABLE | APPROVED |
| [#10229](https://github.com/BuilderIO/agent-native/pull/10229) | `120194e6557336c7f2e599f14370750915535f10` | enzoames | UNKNOWN | REVIEW_REQUIRED |
| [#10226](https://github.com/BuilderIO/agent-native/pull/10226) | `b0c9db1eb7076e82f844de9c90b146bac9f181ff` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#10224](https://github.com/BuilderIO/agent-native/pull/10224) | `5e2109e894c0ddf91e8feeb7fd8151e18a25fdd2` | 3mdistal | MERGEABLE | APPROVED |
| [#10222](https://github.com/BuilderIO/agent-native/pull/10222) | `f3f644a0b9c7246807153c3fb247aac19add55ad` | 3mdistal | MERGEABLE | APPROVED |
| [#10221](https://github.com/BuilderIO/agent-native/pull/10221) | `bb972f068b73caddc41a94245b9c071b1aba4c9b` | 3mdistal | CONFLICTING | APPROVED |
| [#10216](https://github.com/BuilderIO/agent-native/pull/10216) | `59c0a733abbdc21aceec9501918aff2157159e57` | kvlshah | UNKNOWN | REVIEW_REQUIRED |
| [#10215](https://github.com/BuilderIO/agent-native/pull/10215) | `4cdb04801f6b3c4578cb0747d649ea8e4ecab23d` | 3mdistal | MERGEABLE | APPROVED |
| [#10214](https://github.com/BuilderIO/agent-native/pull/10214) | `62f2238b15e9409e9bd0d65f35adcec08b04cbc4` | 3mdistal | MERGEABLE | APPROVED |
| [#10213](https://github.com/BuilderIO/agent-native/pull/10213) | `002400b947ce8d0809f10e4e285d7628b4066d5a` | 3mdistal | MERGEABLE | REVIEW_REQUIRED |
| [#10210](https://github.com/BuilderIO/agent-native/pull/10210) | `918c087b9065151e5f03451e27c006e656fedef2` | 3mdistal | MERGEABLE | REVIEW_REQUIRED |
| [#10209](https://github.com/BuilderIO/agent-native/pull/10209) | `eb07dfbb7744729f8b23e3383e78f5c233860a85` | enzoames | UNKNOWN | APPROVED |
| [#10208](https://github.com/BuilderIO/agent-native/pull/10208) | `60851c2cc02d2164dbe9707b56402b6415f31de2` | liamdebeasi | MERGEABLE | REVIEW_REQUIRED |
| [#10207](https://github.com/BuilderIO/agent-native/pull/10207) | `938265eea8de39916adca50c57e0b8dfbf7f6127` | 3mdistal | MERGEABLE | APPROVED |
| [#10206](https://github.com/BuilderIO/agent-native/pull/10206) | `1fa313f50b5f8819b9f70c2cf7307770df704cac` | liamdebeasi | MERGEABLE | REVIEW_REQUIRED |
| [#10204](https://github.com/BuilderIO/agent-native/pull/10204) | `cd826e23424d8d7ad4e8acdd3d033fc20341eacf` | 3mdistal | MERGEABLE | APPROVED |
| [#10202](https://github.com/BuilderIO/agent-native/pull/10202) | `fee641562c8ee4dbe4d7ad5fdb156811264574cc` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10200](https://github.com/BuilderIO/agent-native/pull/10200) | `f32eaed5a448313cf94a0a055d5732314144d7a2` | liamdebeasi | MERGEABLE | REVIEW_REQUIRED |
| [#10199](https://github.com/BuilderIO/agent-native/pull/10199) | `d61e7189e6045246d91c525749b983c27d02a1e7` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#10198](https://github.com/BuilderIO/agent-native/pull/10198) | `eeabffc0a93a85faaf628ba369d839079f9bf17a` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#10197](https://github.com/BuilderIO/agent-native/pull/10197) | `f521ea7ef176ccd66f8cd67dc90273a0e92b8993` | shomix | UNKNOWN | REVIEW_REQUIRED |
| [#10195](https://github.com/BuilderIO/agent-native/pull/10195) | `d3d9f38f8943a4ad99b41ffe7e2d3c6f37794854` | steve8708 | MERGEABLE | APPROVED |
| [#10192](https://github.com/BuilderIO/agent-native/pull/10192) | `78e726264355109b7e336aa5377c5d3a201dd169` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#10191](https://github.com/BuilderIO/agent-native/pull/10191) | `6de44bc431693c332399044d27ecd84ead0eb9f1` | shomix | UNKNOWN | APPROVED |
| [#10185](https://github.com/BuilderIO/agent-native/pull/10185) | `8082db537fb8fd96f09ad167e109874aa3e20287` | shawnmcclelland | CONFLICTING | REVIEW_REQUIRED |
| [#10183](https://github.com/BuilderIO/agent-native/pull/10183) | `ac38cc524b3eecf44225a2e076d7bc911dc67e7d` | shawnmcclelland | CONFLICTING | APPROVED |
| [#10176](https://github.com/BuilderIO/agent-native/pull/10176) | `caf92a9daf0012cb65e2c968fb25239d19f0ceb3` | 3mdistal | MERGEABLE | APPROVED |
| [#10175](https://github.com/BuilderIO/agent-native/pull/10175) | `471c5cd26e7b89c58b6828238866b41e527fcdab` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#10172](https://github.com/BuilderIO/agent-native/pull/10172) | `76a5838ff4d289a0913fc57cd6b6da8f9529f3ee` | shawnmcclelland | MERGEABLE | APPROVED |
| [#10170](https://github.com/BuilderIO/agent-native/pull/10170) | `1a590a6b709e67b6cfe351fc2580d0633977e2d2` | shawnmcclelland | CONFLICTING | APPROVED |
| [#10169](https://github.com/BuilderIO/agent-native/pull/10169) | `032b531fc77c1eb1f1b3facfa0a3791e4cfeb5ca` | shawnmcclelland | MERGEABLE | APPROVED |
| [#10168](https://github.com/BuilderIO/agent-native/pull/10168) | `40c35a6199668ac70a762693558d08724fcf82e7` | shawnmcclelland | MERGEABLE | APPROVED |
| [#10167](https://github.com/BuilderIO/agent-native/pull/10167) | `81a8d8cc54091f1b9ed96a68e3cf7407450c0118` | shawnmcclelland | MERGEABLE | APPROVED |
| [#10166](https://github.com/BuilderIO/agent-native/pull/10166) | `0321f074c9371b8fd9ea90b10310fd63053be20f` | shawnmcclelland | MERGEABLE | APPROVED |
| [#10164](https://github.com/BuilderIO/agent-native/pull/10164) | `8283aec999cad27b0f97a1cc10b84757fe1ec09b` | shawnmcclelland | MERGEABLE | APPROVED |
| [#10163](https://github.com/BuilderIO/agent-native/pull/10163) | `8320db6cbf57840b48688dd51e82f0a9d8d59a5b` | 3mdistal | MERGEABLE | APPROVED |
| [#10162](https://github.com/BuilderIO/agent-native/pull/10162) | `4f91ea45241359d09d7ff0269b2220babd639932` | shawnmcclelland | MERGEABLE | APPROVED |
| [#10159](https://github.com/BuilderIO/agent-native/pull/10159) | `c4cd3e0cbb79ee3301727c6b7342ea411a37c36b` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10158](https://github.com/BuilderIO/agent-native/pull/10158) | `7550434a626bc74f5e8814c28b77631457e7183d` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#10156](https://github.com/BuilderIO/agent-native/pull/10156) | `412ef3caea5584a35f3f482892671b4d7f770496` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10154](https://github.com/BuilderIO/agent-native/pull/10154) | `07ab0716365b08bb04330efe9712e1b493ec6879` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#10149](https://github.com/BuilderIO/agent-native/pull/10149) | `3331d393ea61c6895be028b4abfa1656501bad49` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#10148](https://github.com/BuilderIO/agent-native/pull/10148) | `6c34d34e83d78d2aa73f486d842f2f7b3496fb10` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#10146](https://github.com/BuilderIO/agent-native/pull/10146) | `68932333b6626dd4d1a96d2cc6b416e066fad22b` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10145](https://github.com/BuilderIO/agent-native/pull/10145) | `7619084f0080e334f32f1a123c87b7c0067fcfd0` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#10143](https://github.com/BuilderIO/agent-native/pull/10143) | `0d02f4cd690d9f371b0c3f0c7d29c10233ff97e5` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10138](https://github.com/BuilderIO/agent-native/pull/10138) | `5eb004205bf6bc11d44f381a1aa568c320a00040` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10133](https://github.com/BuilderIO/agent-native/pull/10133) | `51719a85577e1844c968378ead946d97380fc18b` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10131](https://github.com/BuilderIO/agent-native/pull/10131) | `204d59541a83f30fdf759f19e737fae4166b8ac1` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10125](https://github.com/BuilderIO/agent-native/pull/10125) | `2eee9b275355885ee96788a85290ac2d6b5711ab` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10124](https://github.com/BuilderIO/agent-native/pull/10124) | `8f7e053e2da5cf1b228a0b8c2f1373558a838678` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10123](https://github.com/BuilderIO/agent-native/pull/10123) | `1af6a48d631612577a45edc743b09b2334bc6574` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#10103](https://github.com/BuilderIO/agent-native/pull/10103) | `b355f1e7cfe37953850c488654735f678b92996e` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10097](https://github.com/BuilderIO/agent-native/pull/10097) | `b3330f1cfe86155367872de9dae91fb7bf239155` | shawnmcclelland | CONFLICTING | APPROVED |
| [#10096](https://github.com/BuilderIO/agent-native/pull/10096) | `f5a5d662c01b13853b4e174247ba3f048e1fc049` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10095](https://github.com/BuilderIO/agent-native/pull/10095) | `71e861313be620db52ad43eae0791a1bf888e43b` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10092](https://github.com/BuilderIO/agent-native/pull/10092) | `22505b1e0ceec3bb35361dae2247cbc335132d6d` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10091](https://github.com/BuilderIO/agent-native/pull/10091) | `29d8550816c7700a2b72659aec82b3bf87fbe12f` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10090](https://github.com/BuilderIO/agent-native/pull/10090) | `1b50280bd803a93dd31089f2f576e9cc370dbb9f` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10087](https://github.com/BuilderIO/agent-native/pull/10087) | `4793341fd89c2f44ae48f3b829344a28874ab82b` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10085](https://github.com/BuilderIO/agent-native/pull/10085) | `85b11fdc967a00d465f14a6f1914b2555a479ce7` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10084](https://github.com/BuilderIO/agent-native/pull/10084) | `a230e2eb70357f1255f7011ba421770b142af2b0` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10081](https://github.com/BuilderIO/agent-native/pull/10081) | `8a3024126ad5d20e310682be4252e7ebba531536` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10079](https://github.com/BuilderIO/agent-native/pull/10079) | `88c07a5df8d371f8fc8efae54f33ed758c36926c` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10076](https://github.com/BuilderIO/agent-native/pull/10076) | `fc8ddf45636cf7df3874ba572ed803a157364b9e` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10075](https://github.com/BuilderIO/agent-native/pull/10075) | `3a9efc8d8d77c41e5ed55c28a01b15be2b8f595c` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10073](https://github.com/BuilderIO/agent-native/pull/10073) | `47c7e9649fe4a5487b8dd742fa0bc5b39b8c547e` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10072](https://github.com/BuilderIO/agent-native/pull/10072) | `ac6e83c1bb1c04d254380bf4893ddbdecf233393` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10070](https://github.com/BuilderIO/agent-native/pull/10070) | `8119dcbd7e4288d8d0640c749ee62d1dde795eb2` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10069](https://github.com/BuilderIO/agent-native/pull/10069) | `ca1c95ba017ffab076b67833d191e5cca40db96f` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10068](https://github.com/BuilderIO/agent-native/pull/10068) | `daeb032765c40b1fb795bfbb9a2461ae87463bc4` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10067](https://github.com/BuilderIO/agent-native/pull/10067) | `c7791de234bd4cfb3d606b8399558535e60ca3fa` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10066](https://github.com/BuilderIO/agent-native/pull/10066) | `1ea72895d567cce2444c5d7ab9d4508b496861bf` | shawnmcclelland | CONFLICTING | REVIEW_REQUIRED |
| [#10065](https://github.com/BuilderIO/agent-native/pull/10065) | `8237d2015f861a188e31a0f0bce9070155b828e1` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10064](https://github.com/BuilderIO/agent-native/pull/10064) | `ce5db04efaf83cbff967c5a40e62b3f1eee4c6a9` | shawnmcclelland | CONFLICTING | REVIEW_REQUIRED |
| [#10063](https://github.com/BuilderIO/agent-native/pull/10063) | `2557014ebf2a1300e994090fceeabf747cabfc12` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10062](https://github.com/BuilderIO/agent-native/pull/10062) | `12de326581d7d3ba5e92b2bee3de00becd2763b9` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#10055](https://github.com/BuilderIO/agent-native/pull/10055) | `fe5e08a32b35af8da9d04f48bef03ec9d58ef833` | 3mdistal | MERGEABLE | APPROVED |
| [#10054](https://github.com/BuilderIO/agent-native/pull/10054) | `63ca8eeac793b1b2bf8dbb94c6215f376115bc5b` | pdmarf | UNKNOWN | REVIEW_REQUIRED |
| [#10051](https://github.com/BuilderIO/agent-native/pull/10051) | `e60c45b9297e4d44d5fc42ac769a5f9cf6cc5b3e` | ecryptoguru | UNKNOWN | REVIEW_REQUIRED |
| [#10050](https://github.com/BuilderIO/agent-native/pull/10050) | `fc41c27de6cfdc8c86cc4448278f880e3f9e82fd` | ecryptoguru | UNKNOWN | REVIEW_REQUIRED |
| [#10049](https://github.com/BuilderIO/agent-native/pull/10049) | `73c8278b24b4f0f01855d169f941a37c3f02b00d` | 3mdistal | CONFLICTING | REVIEW_REQUIRED |
| [#10032](https://github.com/BuilderIO/agent-native/pull/10032) | `7cbf0d2ff8d47f4670584f75b023919963557744` | 3mdistal | MERGEABLE | APPROVED |
| [#10031](https://github.com/BuilderIO/agent-native/pull/10031) | `ea66c5ac342b4992067620442e7a1b607aa043a3` | 3mdistal | MERGEABLE | APPROVED |
| [#10030](https://github.com/BuilderIO/agent-native/pull/10030) | `6bf2e45b42d658f1d161f5036bdec570b8d1e4c0` | 3mdistal | MERGEABLE | APPROVED |
| [#10029](https://github.com/BuilderIO/agent-native/pull/10029) | `f8062b53673346946d4ec2d8fc7998e6d28e9780` | 3mdistal | CONFLICTING | APPROVED |
| [#10028](https://github.com/BuilderIO/agent-native/pull/10028) | `0964b41b767dd98b7c3df5e60d689b9698bbd7fa` | 3mdistal | MERGEABLE | APPROVED |
| [#10027](https://github.com/BuilderIO/agent-native/pull/10027) | `e1676ab2039df43de58475fcf2f948b8dd77c92f` | 3mdistal | CONFLICTING | APPROVED |
| [#10025](https://github.com/BuilderIO/agent-native/pull/10025) | `deed8edbc31a20b26247ae51609c79e2a4b92ba6` | 3mdistal | MERGEABLE | APPROVED |
| [#10023](https://github.com/BuilderIO/agent-native/pull/10023) | `8c1efba56ae70da63428ad9495e6c0d9fc59c315` | 3mdistal | MERGEABLE | APPROVED |
| [#10022](https://github.com/BuilderIO/agent-native/pull/10022) | `66b63e93f59527eb19ee48252a976560fd8c35ae` | 3mdistal | MERGEABLE | APPROVED |
| [#10021](https://github.com/BuilderIO/agent-native/pull/10021) | `cf4eadea23981f2d717aa72d760b5815c33beb30` | 3mdistal | CONFLICTING | REVIEW_REQUIRED |
| [#10020](https://github.com/BuilderIO/agent-native/pull/10020) | `109aaccee714ac9196aa0ffd7174726b32e018b5` | 3mdistal | MERGEABLE | REVIEW_REQUIRED |
| [#10018](https://github.com/BuilderIO/agent-native/pull/10018) | `8b14496373305d014cfbeb99476310963a0d9026` | 3mdistal | MERGEABLE | APPROVED |
| [#10014](https://github.com/BuilderIO/agent-native/pull/10014) | `76d2eaeb2e654532ae5ec17f0c5fec6d9e8117c7` | 3mdistal | MERGEABLE | REVIEW_REQUIRED |
| [#10012](https://github.com/BuilderIO/agent-native/pull/10012) | `5a22c90a718009a9c93defc0b1aef94435a60262` | 3mdistal | MERGEABLE | APPROVED |
| [#10009](https://github.com/BuilderIO/agent-native/pull/10009) | `64cd09efe4c99c027ee56ad9a2a5d62bb01e7730` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#9934](https://github.com/BuilderIO/agent-native/pull/9934) | `174cce2622abcef76d1ff324d43d819d45a4337c` | 3mdistal | MERGEABLE | APPROVED |
| [#9933](https://github.com/BuilderIO/agent-native/pull/9933) | `807c22702b7f4da8d3d07ab2a24071244a0e4f94` | 3mdistal | MERGEABLE | APPROVED |
| [#9932](https://github.com/BuilderIO/agent-native/pull/9932) | `c2359c1737c8deef14cfafd7e8e5b61a99600b9e` | 3mdistal | MERGEABLE | APPROVED |
| [#9931](https://github.com/BuilderIO/agent-native/pull/9931) | `c456070305c7c05f3d2d8ce64627359d89a6a68e` | 3mdistal | MERGEABLE | APPROVED |
| [#9930](https://github.com/BuilderIO/agent-native/pull/9930) | `8649006536ad2d9ff8d95140d14624cb5b5cb170` | 3mdistal | MERGEABLE | APPROVED |
| [#9924](https://github.com/BuilderIO/agent-native/pull/9924) | `0ceb1715980bb752a7b8aa8bfae5c687b4b15c0b` | app/dependabot | UNKNOWN | REVIEW_REQUIRED |
| [#9915](https://github.com/BuilderIO/agent-native/pull/9915) | `090f3c9499ffd9c856de39c11b2aa9ae729cbce4` | cakriwut | UNKNOWN | REVIEW_REQUIRED |
| [#9894](https://github.com/BuilderIO/agent-native/pull/9894) | `99acd7d343760a5ac8762b5f4aac92d650037d53` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#9865](https://github.com/BuilderIO/agent-native/pull/9865) | `13e9d2db1ce5094ac6292f15a2cfcde2a945a78b` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#9859](https://github.com/BuilderIO/agent-native/pull/9859) | `4f811dd08f42fe245743ec0c94dc4b78f61e503d` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#9855](https://github.com/BuilderIO/agent-native/pull/9855) | `afe95012077686d022c90fca59920807d060f6f0` | shomix | UNKNOWN | APPROVED |
| [#9814](https://github.com/BuilderIO/agent-native/pull/9814) | `6a120d714bd1e51a9f662446a65fb992e026b7d4` | enzoames | UNKNOWN | APPROVED |
| [#9797](https://github.com/BuilderIO/agent-native/pull/9797) | `984b0492cc85a338f573e766f122efed0663c15b` | shawnmcclelland | MERGEABLE | REVIEW_REQUIRED |
| [#9791](https://github.com/BuilderIO/agent-native/pull/9791) | `0bc2a1c16dddde6cff8b23ed060ee2c64f58bda6` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9790](https://github.com/BuilderIO/agent-native/pull/9790) | `61b915fe9caa7ab5b83df38d23973a83975c5a51` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9786](https://github.com/BuilderIO/agent-native/pull/9786) | `c26e3e0d4d1f3e034779575a98cb5fcb5d0590b3` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9767](https://github.com/BuilderIO/agent-native/pull/9767) | `cb70a895ee3e8e53873e7aad553f9aeb1786c8f5` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9751](https://github.com/BuilderIO/agent-native/pull/9751) | `71d728b467c6888c19e068b9cc46cc556464e696` | builder-factory | MERGEABLE | REVIEW_REQUIRED |
| [#9721](https://github.com/BuilderIO/agent-native/pull/9721) | `3dc48417dda804469355c6d6e5d99a1f89e3f711` | 3mdistal | MERGEABLE | APPROVED |
| [#9688](https://github.com/BuilderIO/agent-native/pull/9688) | `dbd4efb754e1c8f1939888c6ff264c346d823f9e` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9677](https://github.com/BuilderIO/agent-native/pull/9677) | `05c6e2ec3f3ae6fc55e2000cb15ab47b2a07ed14` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9676](https://github.com/BuilderIO/agent-native/pull/9676) | `2dc5817dc7e18cbc381b019f1d0eb50a0df5e81b` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9667](https://github.com/BuilderIO/agent-native/pull/9667) | `cdeeed157ee983feb84c06ba173ceb0f3e39431e` | builder-factory | MERGEABLE | REVIEW_REQUIRED |
| [#9603](https://github.com/BuilderIO/agent-native/pull/9603) | `b544323bc335486a85e7752987cbfedbe390bde1` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9583](https://github.com/BuilderIO/agent-native/pull/9583) | `f93da3e3a8e7a1b2c52f12d6bea2c511c97a18d8` | builder-factory | MERGEABLE | REVIEW_REQUIRED |
| [#9582](https://github.com/BuilderIO/agent-native/pull/9582) | `9892b0c0e102d44d5f4afdddbc73d45579faab25` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9535](https://github.com/BuilderIO/agent-native/pull/9535) | `cd0233b422792dc752209eac67b0204af306a55d` | ankur-arch | UNKNOWN | REVIEW_REQUIRED |
| [#9533](https://github.com/BuilderIO/agent-native/pull/9533) | `2261691bb50521e02632105a43830b3582eb9198` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9532](https://github.com/BuilderIO/agent-native/pull/9532) | `08f8f033130af41015830d07ff8de0dfd5d0dec6` | builder-factory | UNKNOWN | APPROVED |
| [#9529](https://github.com/BuilderIO/agent-native/pull/9529) | `cc7b4b8c8ad8c388f4cda3a6a99d041ba7c289e0` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9524](https://github.com/BuilderIO/agent-native/pull/9524) | `7b7723ebfc213840a97342bfa74338aa006d1e99` | builder-factory | UNKNOWN | CHANGES_REQUESTED |
| [#9523](https://github.com/BuilderIO/agent-native/pull/9523) | `4d5bbb73ca824461f272ac6012f2102c69ac5524` | builder-factory | MERGEABLE | REVIEW_REQUIRED |
| [#9521](https://github.com/BuilderIO/agent-native/pull/9521) | `a7276994737d89dd9a8359e845d9c023bca57bbe` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9500](https://github.com/BuilderIO/agent-native/pull/9500) | `35d5493d0e8eeaea2dd34beef67ef97ff4478617` | builder-factory | UNKNOWN | CHANGES_REQUESTED |
| [#9399](https://github.com/BuilderIO/agent-native/pull/9399) | `e75ff8f97d252140b330e1ffd6bfb9cd321219be` | steve8708 | MERGEABLE | REVIEW_REQUIRED |
| [#9383](https://github.com/BuilderIO/agent-native/pull/9383) | `70864c0c6f6667925101dd77f3e47e71bed002c1` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9343](https://github.com/BuilderIO/agent-native/pull/9343) | `fa5b79454a4869859e8f0fd9b97d3964f1f373c6` | builder-factory | MERGEABLE | REVIEW_REQUIRED |
| [#9327](https://github.com/BuilderIO/agent-native/pull/9327) | `03f1036bd869ac41564dfa45dfd00fddf63a958b` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9318](https://github.com/BuilderIO/agent-native/pull/9318) | `301227e2b0720d748aabc55dd876528a052ee39a` | app/builder-io-integration | UNKNOWN | REVIEW_REQUIRED |
| [#9307](https://github.com/BuilderIO/agent-native/pull/9307) | `cf31cac6a80a2af344d9eb3709674a6affda184e` | builder-factory | CONFLICTING | REVIEW_REQUIRED |
| [#9302](https://github.com/BuilderIO/agent-native/pull/9302) | `11f9967e00ca40575482e6532831700440c21eb8` | builder-factory | UNKNOWN | APPROVED |
| [#9269](https://github.com/BuilderIO/agent-native/pull/9269) | `7b57492bf61148d952fa291216b8835976a8d193` | builder-factory | UNKNOWN | APPROVED |
| [#9203](https://github.com/BuilderIO/agent-native/pull/9203) | `4d6410f39656260930b1dbfd93677684788403c0` | maxiaochaos | UNKNOWN | REVIEW_REQUIRED |
| [#9201](https://github.com/BuilderIO/agent-native/pull/9201) | `e52f7861f36608339540e0d9f0f9443ff1faaf33` | builder-factory | UNKNOWN | CHANGES_REQUESTED |
| [#9189](https://github.com/BuilderIO/agent-native/pull/9189) | `f69c827c639f7f35c6c64456b76f20a0e20bcc7b` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9170](https://github.com/BuilderIO/agent-native/pull/9170) | `cef74ec16b6c4c99a8eb566af3c4a82a01d113ba` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#9162](https://github.com/BuilderIO/agent-native/pull/9162) | `2f9602d2a100612beb9d8fd95deecdc3369d3806` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#9160](https://github.com/BuilderIO/agent-native/pull/9160) | `e6b9eee00cafe7983bc74ce21ebba767af3206e5` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#9159](https://github.com/BuilderIO/agent-native/pull/9159) | `220b4f900e398be617e3884ad1af01f10c5eab55` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#9158](https://github.com/BuilderIO/agent-native/pull/9158) | `cba271553ea0b46209310af11d15874033f8f193` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#9146](https://github.com/BuilderIO/agent-native/pull/9146) | `099cef84f50722f2eca69dec1929c2f7bce76229` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#9144](https://github.com/BuilderIO/agent-native/pull/9144) | `ab70e5cda1121f0bb3e6fc490ec9d8e67ffbdd98` | builder-factory | UNKNOWN | APPROVED |
| [#9138](https://github.com/BuilderIO/agent-native/pull/9138) | `6ee7a927c948119edc85802cd2e36a0ef65eaf0f` | builder-factory | MERGEABLE | REVIEW_REQUIRED |
| [#9108](https://github.com/BuilderIO/agent-native/pull/9108) | `4ab18430312a7b946cee36786160834dd7cbf86c` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#9102](https://github.com/BuilderIO/agent-native/pull/9102) | `e85a57e73bdf4973870f523fdde979ae9fb075de` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#9078](https://github.com/BuilderIO/agent-native/pull/9078) | `836375ec1d1c52cbc0fe078406f8165a9739981a` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#9072](https://github.com/BuilderIO/agent-native/pull/9072) | `21234b4073ec025cbc8edf9f9ecc4080e86c6ed6` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#9069](https://github.com/BuilderIO/agent-native/pull/9069) | `5b7ef8f86619405de975e6b06e9ea63997cd6616` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#9062](https://github.com/BuilderIO/agent-native/pull/9062) | `e5fb8e366c780d50ada1bd99eb5a9dbed65d390f` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#9061](https://github.com/BuilderIO/agent-native/pull/9061) | `2c04acb635d17d6e885942213ef4602879b0ae25` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#9059](https://github.com/BuilderIO/agent-native/pull/9059) | `9e5d69f24501449ebe5f7ab4f49757a0072be670` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#9057](https://github.com/BuilderIO/agent-native/pull/9057) | `4948c96b10c1b30b8a24d08c360f8bbc86870f80` | Jennycruzy | UNKNOWN | REVIEW_REQUIRED |
| [#9055](https://github.com/BuilderIO/agent-native/pull/9055) | `bf38ea7acb7425b51072449d0b77c2990c9dbf82` | Jennycruzy | UNKNOWN | REVIEW_REQUIRED |
| [#9052](https://github.com/BuilderIO/agent-native/pull/9052) | `19da5f75ae1d40a4acd5eb34ed5d7babd492c868` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#9041](https://github.com/BuilderIO/agent-native/pull/9041) | `d9aed7d24d167339f94c141be8791c862c1f5f0a` | lhjl-j | UNKNOWN | REVIEW_REQUIRED |
| [#9028](https://github.com/BuilderIO/agent-native/pull/9028) | `d617351b58ea2722db64bdabb4300a31ef4e1800` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#9014](https://github.com/BuilderIO/agent-native/pull/9014) | `62e42cb73d1788e22e44da80c4bd12af9b06bd91` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#8967](https://github.com/BuilderIO/agent-native/pull/8967) | `eb9cd4b37b7a2916db168ecb4cff0f496f00d95d` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#8966](https://github.com/BuilderIO/agent-native/pull/8966) | `d69cc2e14d8abeb1121f28ecdbbf75c45981e8ae` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#8940](https://github.com/BuilderIO/agent-native/pull/8940) | `e6c8948f47e4828d15ec11a21aeecff8783cda69` | shittiidavincii | UNKNOWN | REVIEW_REQUIRED |
| [#8935](https://github.com/BuilderIO/agent-native/pull/8935) | `bf66160450f5e4ddaf9753c3632bdb806ecae627` | shittiidavincii | UNKNOWN | REVIEW_REQUIRED |
| [#8926](https://github.com/BuilderIO/agent-native/pull/8926) | `99d4933afad1d64b900703a59c5c9a6e8fe80b89` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#8919](https://github.com/BuilderIO/agent-native/pull/8919) | `bd69d51a1baa384e4a08f9781e394f4a3d97c14c` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#8912](https://github.com/BuilderIO/agent-native/pull/8912) | `804b287f92bb822b79602e4ae4bc452e99fea4eb` | Bl0ck154 | UNKNOWN | REVIEW_REQUIRED |
| [#8909](https://github.com/BuilderIO/agent-native/pull/8909) | `ed7da21bcb7956a02bd7450693954c69a61c6787` | Bl0ck154 | UNKNOWN | REVIEW_REQUIRED |
| [#8903](https://github.com/BuilderIO/agent-native/pull/8903) | `58603814ad24e0c8025a0ab2b06d9880a794170a` | pdmarf | UNKNOWN | REVIEW_REQUIRED |
| [#8869](https://github.com/BuilderIO/agent-native/pull/8869) | `9edadd709387619f2357e32875415a62c7ab9880` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#8856](https://github.com/BuilderIO/agent-native/pull/8856) | `e560b6b339cc125fd6fa9ff28a1425c1a2956885` | builder-factory | CONFLICTING | CHANGES_REQUESTED |
| [#8851](https://github.com/BuilderIO/agent-native/pull/8851) | `6c8c9e95cca2618682bb92de6f1acca665eceb2d` | builder-factory | MERGEABLE | REVIEW_REQUIRED |
| [#8838](https://github.com/BuilderIO/agent-native/pull/8838) | `3f423d64cb2eb538b38a8ff9d4fcb024cb74e92d` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#8835](https://github.com/BuilderIO/agent-native/pull/8835) | `987fe315f88be5920a1e5be5d71250b54bfdc8d2` | builder-factory | MERGEABLE | CHANGES_REQUESTED |
| [#8807](https://github.com/BuilderIO/agent-native/pull/8807) | `38d9fc43e1a1844d0ec88797c5f7a70196dc3a50` | app/builder-io-integration | UNKNOWN | APPROVED |
| [#8798](https://github.com/BuilderIO/agent-native/pull/8798) | `8674eecb8609ec6ccebed8cd909da8c35489c811` | app/builder-io-integration | CONFLICTING | APPROVED |
| [#8780](https://github.com/BuilderIO/agent-native/pull/8780) | `d08e942340c61f8bae748b7fb7b46294655ced8a` | app/builder-io-integration | UNKNOWN | APPROVED |
| [#8764](https://github.com/BuilderIO/agent-native/pull/8764) | `9c3a74a426f92c86c1310e7236e44afc1e3d5526` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#8763](https://github.com/BuilderIO/agent-native/pull/8763) | `9577e6a38bc380e3935aaa42824bc1eade8d3cee` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#8762](https://github.com/BuilderIO/agent-native/pull/8762) | `eff272436a3d2997f152f7549c2950e995a4656e` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#8746](https://github.com/BuilderIO/agent-native/pull/8746) | `622c8f455f21300e5b1d39f5d576051a697a5b0f` | builder-factory | MERGEABLE | APPROVED |
| [#8717](https://github.com/BuilderIO/agent-native/pull/8717) | `46e8674485945c96d243ec15b4d9b169098f0063` | builder-factory | UNKNOWN | REVIEW_REQUIRED |
| [#8696](https://github.com/BuilderIO/agent-native/pull/8696) | `12ba2a396b47f0395bc79476ad2694c00766def9` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#8695](https://github.com/BuilderIO/agent-native/pull/8695) | `81b01eb0db8cddfc3a35354bd1f10c6bcc2ac036` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#8694](https://github.com/BuilderIO/agent-native/pull/8694) | `a756ee7b723f139b8ed93b334a46a66d015514ef` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#8693](https://github.com/BuilderIO/agent-native/pull/8693) | `10edda4123c7eaf25441c79b15aca5cac1a7bdc1` | nevilhulspas | UNKNOWN | REVIEW_REQUIRED |
| [#8590](https://github.com/BuilderIO/agent-native/pull/8590) | `55b4ea8fcb3ddc06502c925b67ad8e22a9396bff` | builderio-bot | MERGEABLE | APPROVED |
| [#8579](https://github.com/BuilderIO/agent-native/pull/8579) | `781d0f220515f18fe8b4514df8a00e40714a26fd` | builderio-bot | UNKNOWN | CHANGES_REQUESTED |
| [#8575](https://github.com/BuilderIO/agent-native/pull/8575) | `08d8c0ebc5407c02745536c77810251e6f7616ad` | builderio-bot | UNKNOWN | APPROVED |
| [#8566](https://github.com/BuilderIO/agent-native/pull/8566) | `4f18a541cc761f843a411522716e8492f571c05a` | sidmohanty11 | UNKNOWN | APPROVED |
| [#8565](https://github.com/BuilderIO/agent-native/pull/8565) | `9cb72cb1f40dc3e2fd8a4871c7be6419bf865d2e` | liamdebeasi | MERGEABLE | REVIEW_REQUIRED |
| [#8562](https://github.com/BuilderIO/agent-native/pull/8562) | `6bf2424437d5a85d3f58b66fe921754a67dbe474` | builderio-bot | UNKNOWN | APPROVED |
| [#8559](https://github.com/BuilderIO/agent-native/pull/8559) | `7ef7652bfc0cc011345d7aa858e09d3aeb8b6235` | builderio-bot | UNKNOWN | REVIEW_REQUIRED |
| [#8487](https://github.com/BuilderIO/agent-native/pull/8487) | `3290ccee770b0d665af31b938317f385e20f9a71` | SmitMachhi | UNKNOWN | APPROVED |
| [#8468](https://github.com/BuilderIO/agent-native/pull/8468) | `740e8339793b94d9afb39cb606ed200815ffec92` | pdmarf | UNKNOWN | REVIEW_REQUIRED |
| [#8249](https://github.com/BuilderIO/agent-native/pull/8249) | `1a9cf4c6a70769b2d45a4f5c8004db7502c86a71` | torrresagus | UNKNOWN | APPROVED |
| [#8241](https://github.com/BuilderIO/agent-native/pull/8241) | `825eb54868e5fd65389b614102fec5b786e3dd1c` | samijaber | UNKNOWN | APPROVED |
| [#7950](https://github.com/BuilderIO/agent-native/pull/7950) | `ed8bcaa657f35218fb271ab313868a3063323274` | joecj-builder | UNKNOWN | APPROVED |
| [#7947](https://github.com/BuilderIO/agent-native/pull/7947) | `a7b706adf6c7b8ec0cc2e6a8bbac533acf29d0c4` | joecj-builder | UNKNOWN | APPROVED |
| [#7892](https://github.com/BuilderIO/agent-native/pull/7892) | `fe187c0cbed44edddc154139edd7ca58470c03a7` | app/builder-io-integration | UNKNOWN | REVIEW_REQUIRED |
| [#7890](https://github.com/BuilderIO/agent-native/pull/7890) | `305d05a9adf07997b7f39ad9056cf42457e2ac03` | samijaber | UNKNOWN | APPROVED |
| [#7827](https://github.com/BuilderIO/agent-native/pull/7827) | `823f07d8ff55619912445c6668ebaa89bea5c2c7` | samijaber | UNKNOWN | APPROVED |
| [#7588](https://github.com/BuilderIO/agent-native/pull/7588) | `62c089285050aa28a94a72ac987f5ea633270707` | app/dependabot | UNKNOWN | REVIEW_REQUIRED |
| [#7582](https://github.com/BuilderIO/agent-native/pull/7582) | `1caa07d106b4f83d52f14630f6d25551196757a2` | maxiaochaos | UNKNOWN | REVIEW_REQUIRED |
| [#5884](https://github.com/BuilderIO/agent-native/pull/5884) | `7b7802cc285ac67f68792df033694803dc6fba63` | eye-doctor-chris | UNKNOWN | REVIEW_REQUIRED |
