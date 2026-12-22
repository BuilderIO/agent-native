# State-machine models

Three TLA+ models next to `execution-lease/`, run by one script:

```bash
pnpm verify:state-machines                      # quick checks, mutations, findings
pnpm verify:state-machines --full               # adds the large-bound checks
pnpm verify:state-machines --only merge-gate
pnpm verify:state-machines --update-coverage    # after re-reading changed covered code
```

Exit 0 passed, 1 a check failed / a mutation or finding stopped failing / covered
code drifted, 2 could not run. The TLA+ tools pin is shared with
`execution-lease/manifest.json`. `.tmp/tla/` caches the jar.

## Results

| Model                | Config                                     | Distinct states | Depth | Proves                                                                                                                                   |
| -------------------- | ------------------------------------------ | --------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| collab-merge         | `CollabMerge.cfg` (quick)                  | 513,702         | 29    | NoLostAckedWrite, MonotonicRevision, NoStaleSnapshotOverwrite, EventualConvergence                                                       |
| collab-merge         | `CollabMergeSafety.cfg` (full)             | 13,293,726      | 30    | the safety half, with one SSE drop and two adoption proposals                                                                            |
| provider-write-queue | `ProviderWriteQueue.cfg` (quick)           | 57,941          | 25    | SingleInFlightPerCaller, FIFOOrderPreserved, NoStaleReadAfterWrite, NoStuckLockOnCrash                                                   |
| provider-write-queue | `ProviderWriteQueueThreeWrites.cfg` (full) | 10,862,749      | 36    | the safety half, three writes                                                                                                            |
| merge-gate           | `RapidMergeGate.cfg` (quick)               | 20,182          | 24    | NeverMergeUncheckedHead, NeverMergeZeroCi, NeverMergeRedRequiredCheck, NeverMergeUnfinishedCheck, NoDuplicateMerge, ReceiptMatchesPinned |

Every mutation in `mutations/` must keep violating its named invariant; each
removes one guard the code has.

## Collab merge (`collab-merge/CollabMerge.tla`)

Code: `editStoredDoc`, `applyUpdate`, `adoptProposal`, `mergeNewerStoredState`
in `packages/core/src/collab/ydoc-manager.ts`; catch-up is `getCollabState`.

- A Yjs update is a set element and merge is union, so duplicate and reordered
  delivery are choices of which pending element to deliver and whether to keep it.
- Two server instances run the read, merge, compare-and-set loop on the stored
  version, retrying up to `MaxAttempts` before returning an error with no ack.
  A write also holds the row lock (`SELECT … FOR UPDATE`) from load to save
  once the row exists, so before the first save two writes can still race and
  the version check is what keeps `NoLostAckedWrite`; `BlindSave` still finds
  that race. Writes load from the stored row, not the instance's cache.
- SSE is emitted after the save. A delivery can be dropped (bounded) or repeated;
  `CatchUp` is the reconnect state-vector diff.
- Adoption is modelled with replace semantics (`db' = proposal + marker`), which
  is stricter than the real merge. That is what lets `NoRebaseGuard` show the
  guard is sufficient for "nothing acked is lost"; the real code's failure
  without the guard is a duplicated insert, which a set cannot show.
- Left out: the check-then-save `await` gap around `isCurrent` (modelled as one
  step), live-copy bindings, text/JSON/XML helpers, local-store outbox. Because
  the text helpers are left out, the model could not show `applyText` skipping
  a save after diffing against a stale cached copy (Dec 2026); a write here is
  always a set union, never a diff.

## Provider write queue (`provider-write-queue/ProviderWriteQueue.tla`)

Code: `enqueueProviderWrite`, `drainProviderWrites`, `reconcileProviderWrite`,
`stopProviderWrite`, `publishCompletedWrites` in
`packages/core/src/provider-api/write-queue.ts`.

- The queue is per caller: `callerKey` hashes connection, app, and principal.
- Claim is fenced by a claim id; the final status update and the
  `preparing -> dispatching` advance both require it.
- A crashed worker is released by lease expiry (`ReapExpired`): `preparing`
  returns to `queued`, `dispatching` becomes `uncertain`. `uncertain` blocks the
  caller's queue until reconcile or abandon. `NoStuckLockOnCrash` covers only
  `running`, not `uncertain`.
- Not modelled: retry delays (`ready_at`, `resume_at`), budgets and pauses,
  replay-safe reconciliation, input incompatibility, the scheduler cursor.

## Rapid merge gate (`merge-gate/RapidMergeGate.tla`)

Code: `.github/workflows/auto-merge-version-packages.yml` (pinned `head_sha`,
`wait`, `verify`, pin recheck, `gh pr merge --admin --match-head-commit`) and
`scripts/release-required-checks.ts` (`evaluateRequiredChecks`,
`waitForRequiredChecks`, `evaluateExactReleaseHead`).

- Status reads are of the PR's current head; the exact read is of the pinned
  head. Both happen twice (wait, verify), then a pin recheck, then the merge.
- A required check that never reported is `pending`, and an empty required set
  is refused, so zero CI never passes.
- `--admin` bypasses branch protection, so the gate's own reads plus
  `--match-head-commit` are the only protection.
- Two gate runs may race; GitHub refuses the second merge of a merged PR.

## Findings

These reproduce against the current design and are expected to keep failing.

1. `SingleInFlightPerAccount` fails (`findings/PerCallerNotPerAccount.cfg`):
   the queue serializes per (connection, principal), not per connection. A UI
   principal and an agent principal on the same connection run writes at the
   same time. The invariant that holds is `SingleInFlightPerCaller`.
2. `NoOverlappingDispatch` fails (`findings/ZombieDispatchOverlap.cfg`): after
   a worker loses its lease mid-dispatch and the `uncertain` head is abandoned,
   the next write dispatches while the deposed worker's provider call may still
   be in flight. `abandonProviderWrite` documents that the original effect may
   still happen.
3. `NeverMergeZeroCi` fails under `/ship-now` (`findings/ShipNowSkipsRemoteCi.cfg`):
   that path admin-merges on local `pnpm prep:urgent` without waiting for remote
   CI. The wait/verify gate with refusal on missing checks is the auto-merge
   release workflow, not `/ship-now`.
4. `NeverMergeRedRequiredCheck` fails (`findings/RerunAfterVerify.cfg`): a
   required check re-run on the pinned head after the final `verify` and before
   `gh pr merge --admin` is not read again, and the admin merge does not check.
   The window is milliseconds; closing it needs a final exact-head read
   immediately before the merge call, which still cannot be atomic with it.

No finding is in `packages/core` code that this change fixes.
