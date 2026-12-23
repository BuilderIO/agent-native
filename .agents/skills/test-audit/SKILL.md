---
name: test-audit
description: >-
  Value bar for tests. Use when writing, changing, reviewing, or pruning tests:
  an authoring gate for new tests plus an audit workflow for low-value,
  implementation-coupled, or duplicative tests and the test-only production
  seams they keep alive.
scope: dev
metadata:
  internal: true
---

# Test Audit

Three modes, one value bar. Authoring mode gates every new or changed test at
write time. Audit mode runs focused sweeps of tests that re-assert source,
duplicate stronger proof, couple behavior to implementation, or keep test-only
production seams alive. Continue broad audits as separate coherent follow-up
PRs; optimize for confidence, not deletion count. Campaign mode prunes one
whole subsystem's test surface (every test file a template or core area owns);
before starting one, read [references/campaign.md](references/campaign.md).

Where a test belongs and which CI lane runs it is owned by
`adding-tests-and-ci`; this skill owns whether the test should exist at all.

## Authoring gate

No new test is the default. Most fixes and features are proven by running the
changed path (`verifying-changes`), not by a test that ships with them; a bug
fix adds a regression test only when it passes the four questions below and
fails on the pre-fix code. Before adding any test, answer four questions; a
missing answer means do not add it:

1. What observable behavior, invariant, or independent contract does it protect?
2. What credible regression makes it fail?
3. Why does existing coverage not already catch that failure? Each contract has
   one primary test owner at the strongest boundary; another layer needs its
   own distinct risk, such as a transport or lifecycle failure the owner cannot
   reach. Prefer extending a table-driven case or shared fixture over a
   near-duplicate test; consolidate duplicated setup in the same change.
4. Does it need a production seam (export, flag, wrapper, injection hook) that no
   production caller needs? If yes, move the test to the real boundary instead.

Then check the test against every [junk pattern](#junk-patterns); a match fails
the gate unless the [retention bar](#retention-bar) names the contract it
independently guards. Then imagine two edits. Break the behavior: a test that
still passes proves nothing. Change the internals but keep every observable
result: a test that fails is pinned to the implementation. Land only new tests
that catch the first edit and survive the second; existing tests follow the
[retention bar](#retention-bar).

Bug regression tests must fail on the pre-fix code for the intended reason and
pass after the owner-boundary repair. A regression test that never demonstrably
failed proves the mock, not the fix. One regression at the owner boundary
covers the bug; do not replay the same scenario at every layer it crosses.

## Junk patterns

The shared checklist for both modes: the authoring gate rejects a new test that
matches one, and audits hunt for existing tests that do.

- assertion-free coverage probes and vacuously true assertions (for example,
  loops or guards that pass because the input list or matched set was empty);
- absence tests for a removed feature, route, or flag;
- self-comparisons and identity copiers;
- copied fixtures, inventories, manifests, or export lists;
- exact source, import, or string greps;
- private predicate or call-shape tests duplicated at real boundaries;
- duplicate invocations of the same contract;
- template-local replays of shared `packages/core` helpers;
- tests whose only purpose is preserving test-only exports, globals, or wrappers;
- dead production code whose only callers are tests;
- expected values produced by the helper or renderer under test;
- mocks that implement the asserted behavior, or one identical mock standing in
  for different APIs;
- fixtures that supply the receipt, admission, or callback ordering the owner
  should produce, or persistence asserted against a store the path never writes;
- capability tests that restate declared flags instead of exercising the
  delivery or acknowledgement the flag promises;
- negative controls that pass for an unrelated reason, such as a denial from a
  different guard or a rejection the production path never reaches;
- names or fixtures that promise more than the input exercises, such as a
  "retires the window" test asserting the window was not cleared.

## Value bar

Tests justify their maintenance cost by protecting behavior, a credible
regression, or an independently meaningful contract. In an audit, an existing
test that must change for behavior-preserving source reorganization is suspect,
not automatically deletable; the authoring gate still rejects new ones.

Before judging a candidate, read the complete test and production owner, its
entry point, callers, callees, sibling implementations, overlapping tests, CI
routing (`scripts/ci-change-scope.ts`, `scripts/ci-test-lanes.ts`), and
relevant history. Read root and scoped `AGENTS.md` files first. When the test
claims dependency-backed behavior, inspect the dependency source or types
directly.

## Discovery

Keep discovery read-only and report evidence before editing. For broad scope,
run parallel read-only sub-agents, one per lane:

- core and shared packages (`packages/`);
- templates (`templates/`);
- root scripts, guards, and tooling (`scripts/`);
- a cross-cutting pattern sweep.

Outside campaign mode, prefer a few high-confidence candidates over a large
speculative inventory. Hunt for the [junk patterns](#junk-patterns).

## Retention bar

Keep a test when it independently enforces a public API, published package,
protocol, config, migration, storage, security, access-scoping, platform,
default, prompt-byte, SSR cache, release, or architecture contract. Also keep:

- call ordering when order is observable behavior;
- regressions with a credible failure mode;
- guard self-tests (`scripts/guard-*.test.ts`) that prove a guard both passes
  and fails, since a guard that cannot fail is the silent-coercion bug;
- source inspection when it is the cheapest independent guard: it fails when
  the contract changes (the user-facing key, byte, or path) and survives an
  identifier-only refactor;
- a retained test that fails on the baseline: treat it as a possible product
  bug, reproduce it, and repair the owner rather than deleting it.

Static or slow is not a deletion reason. A test that resembles implementation
may still be the independent contract; prove otherwise before removing it.

## Candidate evidence

Record every field below before editing. A missing field means the candidate is
not ready for deletion:

- exact test name and location;
- what failure it can actually detect;
- non-test callers of the covered production or support seam;
- stronger remaining owner-boundary proof, or why no proof is needed;
- relevant history and the reason the test or seam exists;
- production or test-support deletion unlocked;
- risk and the focused validation command.

## Edit shape

Choose one coherent owner-boundary batch. Delete obsolete test-only exports,
globals, wrappers, and dead production paths instead of preserving aliases.
Move retained regressions to their canonical owners. Consolidate repeated
package or dependency assertions into one generic contract.

Prefer net-negative production LOC. Do not add replacement tests that restate
the same implementation, and do not convert uncertain candidates into cleanup
to increase deletion counts.

## Validation

Never edit source or tests while Vitest is running in the checkout; read
`concurrent-agents` first in a shared checkout.

1. Run the smallest owner and sibling tests with
   `pnpm --filter <package> exec vitest --run <path-or-filter>`, or
   `tsx --test <file>` for root `scripts/*.test.ts`.
2. When a deletion claims coverage is preserved, measure it: run the owning
   package with `--coverage` before and after and compare line and branch
   totals.
3. For removed source greps or plan assertions, run the executable script,
   guard (`pnpm guard:<name>`), or dry-run that owns the real contract.
4. Run `oxfmt` on changed files, then `git diff --check`.
5. Run the package's fast lane (`pnpm test:fast` for cross-cutting batches);
   `.db.test.ts`, `.integration.*`, and `.e2e.*` files are excluded there, so
   name and run any you touched.
6. Inspect `git diff --numstat`; report production/tooling separately from
   tests and test support.
7. Publishable package source changes (`packages/core`, `packages/dispatch`,
   `packages/scheduling`, `packages/pinpoint`) need a `.changeset/*.md`;
   test-only deletions do not.

## Landing and continuation

Commit, push, open a PR, or land only when authorized; use `ship`. Land one
coherent PR at a time; after landing, refresh from current `main` and rerun
read-only discovery for the next high-confidence batch.

## Handoff

Report:

- root cause and removed low-value categories;
- production owner simplifications;
- retained false positives and why they remain valuable;
- focused and full proof actually run, with before/after coverage when measured;
- production versus test LOC;
- PR and merge state;
- named follow-ups.

## Related Skills

- `adding-tests-and-ci` — where a test lives and which lane runs it.
- `verifying-changes` — the proof required before reporting done.
- `fix-at-the-boundary` — finding the owner a regression belongs to.
