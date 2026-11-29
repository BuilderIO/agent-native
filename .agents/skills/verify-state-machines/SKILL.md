---
name: verify-state-machines
description: >-
  Model-check the collab merge and snapshot adoption, the provider write queue,
  and the exact-head release merge gate with TLA+. Use when changing
  persistMergedState, applyUpdate, adoptProposal, drainProviderWrites,
  reconcileProviderWrite, stopProviderWrite, release-required-checks.ts, or
  auto-merge-version-packages.yml.
scope: dev
---

# Verify the state machines

`verification/NOTES-state-machines.md` has the bounds, results, what each model
leaves out, and the findings. Specs live in `verification/{collab-merge,provider-write-queue,merge-gate}/`.

```bash
pnpm verify:state-machines
```

Needs Java 11 or newer; the first run downloads the pinned TLA+ tools to `.tmp/tla/`.
Exit 0 passed, 1 a check or mutation failed or covered code changed, 2 could not run.
`--full` adds the large-bound checks (about 1.5 minutes more).

## When your change touches covered code

The runner fails with "covered code changed". Re-read the model action for that
function, change the action if the protocol changed, run the command, then
`pnpm verify:state-machines --update-coverage`.

## Reading a failure

A violation in a `checks` config is a real bug or a modelling error. Walk the
trace against the code. Never weaken an invariant, drop a mutation, or shrink a
bound to get a pass. A mutation that stops failing means the check lost the
ability to catch that break; fix the model first.
