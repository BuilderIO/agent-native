---
name: verifying-changes
description: >-
  Concrete, per-area proof that a change actually works before reporting it
  fixed, done, or "should work now" — which dev server, test command, or
  invocation proves a template UI change, an action, a migration, a guard, or
  a core/package change. Use before every wrap-up, and before stopping
  mid-task to ask permission instead of continuing.
scope: dev
metadata:
  internal: true
---

# Verifying Changes

## Scale the verification

On the final edit, run the narrowest check that directly observes the changed
behavior. For a bug fix, record the original failure and replay the same inputs
through the same entry point after the fix. If correctness depends on an uncertain
assumption, test it in the affected code or running app. Investigate a failing
check and rerun it after the fix.

- For a localized one-line or small-file change, inspect the diff and run the
  narrowest relevant test, typecheck, formatter, or direct invocation. Do not
  run `pnpm run prep`, browser automation, or restart a dev server unless the
  changed area requires it.
- For an action or capability-card change, use the focused action/card check.
  Restart only when the runtime process must reload registration or the change
  explicitly affects startup.
- Escalate to package-wide tests or `pnpm run prep` for shared contracts,
  cross-cutting changes, migrations, or when a focused check exposes a wider
  failure. Keep repository-required guards and doctor checks when they apply.

## Proof by area

| You changed | What proves it | Command |
| --- | --- | --- |
| Template UI/behavior (`templates/<app>/app/**`) | Drive the real page and check console + network, not just the diff | `pnpm --filter <app> dev` (or root `pnpm dev` for the gateway), then click through the exact flow with whatever browser tool is available; check for console errors and failed (4xx/5xx) requests on that page. A sign-in screen is not a blocker: `POST /_agent-native/auth/local-dev` from the page's own context (Playwright `page.request.post`) signs in as the local dev account |
| An action (`templates/<app>/actions/*.ts`) | Call it with representative args and inspect the real return value | `cd templates/<app> && pnpm action <name> --key value`; for a write, follow with `pnpm action db-query --sql "SELECT ..."` to confirm the row actually landed |
| Schema/migration | Boot the app so migrations run, then read back the new column/table | `pnpm --filter <app> dev` once, then `cd templates/<app> && pnpm action db-query --sql "..."` (`action` is a per-template script, not a root one); `pnpm guard:additive-migrations` catches destructive DDL before CI does. For a core store: `pnpm gen:store-registry`, then `pnpm guard:release-schema-complete` |
| A guard/lint script (`scripts/guard-*.{mjs,ts}`) | Run it directly against a case that should now pass and one that should still fail | `pnpm guard:<name>` (name matches the `package.json` script); `pnpm guards` for the full sweep |
| `packages/core` or another publishable package | Run that package's actual tests, not just typecheck | `pnpm --filter @agent-native/core exec vitest --run <changed.spec.ts>`, or `pnpm test:core-integration` for cross-cutting paths |
| A CI job, workflow, or `scripts/ci-*.ts` | Show the new scope on real history; the PR's own CI is a full run and cannot show it | `node --experimental-strip-types --test scripts/ci-change-scope.test.ts`, then run `scripts/ci-change-scope.ts` with `GITHUB_OUTPUT` on real `main` commits; see `adding-tests-and-ci` |
| A deploy guide (`node-js.mdx`, `docker.mdx`, `netlify.mdx`, `vercel.mdx`) or a package a standalone Chat app installs | Run the documented path: scaffold, migrate a real Postgres, build, run, sign up, restart | `pnpm qa:deploy-paths --target node`, `docker` (Docker required; it starts its own Postgres), or `presets` (the Netlify and Vercel build output). `--target netlify` or `vercel` deploys to a real `an-deploy-ci-<host>-<slot>` project, created once and reused, and needs `DEPLOY_CHECK_DATABASE_URL` plus that host's login (`--netlify-account-slug`, `--vercel-scope`). `--source npm` proves what is published instead of this checkout |
| How fast a new workspace gets created (`packages/core/src/cli/create.ts`, `git-http.ts`, or a create package) | Compare cold runs against what npm users get now: time, bytes, and connections per phase | `pnpm bench:create` compares npm `latest` with this checkout, packed. Add `--target <spec or .tgz>` to compare others, `--runs 3` before quoting times, and `--pnpm-install` to include the workspace's install. `--standalone` measures the Getting Started path; `--add-app <template>` also times adding an app to the new workspace |
| Cross-cutting change, or unsure which area | Workspace-wide pass | `pnpm run prep` (fmt + typecheck + `test:fast` + `guards`, run in parallel) |
| Deployed behavior (when requested or environment-specific) | Add a deployed check only when requested or a concrete beta/production difference could make local proof misleading (for example, deploy-time config or secrets, host/cookie/OAuth settings, CDN/SSR, serverless runtime, storage, or external connectivity). A merge-triggered deploy alone is not a reason to retest every path remotely; focused local proof and required CI are the default. When warranted, exercise the affected path on that environment and inspect relevant logs; deploy success alone is not behavior proof |
| Docs only (`.md`, `AGENTS.md`, `SKILL.md`) | Nothing to run | Say "docs-only, no runtime check applies" — don't invent a verification step |

For any user-visible change, put the proof in the reply: a screenshot of the
surface you just drove, or the actual query result / log line for backend work.
"Show me screenshots" is a standing expectation, not a special request.

`pnpm test:fast` excludes `.db.test.ts` / `.integration.*` / `.e2e.*` /
`.live.*` / `.perf.*` suites. If your change touches one of those, name and
run that specific file — `test:fast` passing does not cover it.

## Production forensics

When inspecting production runs, query interactive and scheduled/background
work as separate populations before summarizing reliability. Report both
`id NOT LIKE 'job-%'` and `id LIKE 'job-%'` (or the repo's current equivalent),
including app, run count, completed count, failure count, and top terminal
reasons for each slice. A healthy interactive sample does not prove scheduled
jobs work.

## When you can't verify

Name the unverified behavior and the exact check that would prove it. Report
the checks you ran and the scope they actually covered. Follow
[`reporting-progress`](../reporting-progress/SKILL.md) for a blocker.
