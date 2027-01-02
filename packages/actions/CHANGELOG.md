# @agent-native/actions

## 0.1.31

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.30

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.29

### Patch Changes

- Release all public npm packages with a patch version bump.
- 99f803f: Register WebMCP tools through `document.modelContext` when available, and support aborting their registration.

## 0.1.28

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.27

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.26

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.25

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.24

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.23

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.22

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.21

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.20

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.19

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.18

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.17

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.16

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.15

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.14

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.13

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.12

### Patch Changes

- 2bac956: The actions skill now has agents say, in each approval-gated action's description, where a person approves it, so an agent that gets `approval_required` points the user to the right page instead of an approval flow that doesn't exist.
- Release all public npm packages with a patch version bump.

## 0.1.11

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.10

### Patch Changes

- 98cab7a: Fix the `actions` CLI exiting silently when launched through a package-manager bin symlink such as `pnpm exec actions`.
- 8a36f2b: The agent skill that `actions init` installs now covers what a Next.js app with Better Auth and an approval flow ran into: a `needsApproval` action can only be approved in the UI through a `verifyApproval` on the registry (which then ignores the CLI's `--approved`), an agent that gets `approval_required` should tell its user where to approve rather than retry, plain GET query values arrive as strings, `init` names the config change without printing the code, and a CLI command that exits 0 with no output is the bin-link bug, with a two-line `runActionCli` runner as the workaround.
- 5f4ad36: The agent skill that `actions init` installs now tells coding agents what a run on 0.1.6 tripped over: once `actions/context.ts` exists, say that an MCP client needs a key, or on the developer's machine the stdio server as `DEV_USER_ID` from `.env.local`; read the session from `headers` and let only request-less CLI and stdio callers through as the dev user; move `init`'s `actions/hello.ts` to the context's builder instead of making `user` optional; and use `pnpm --silent`, spelled out, with `--token`.
- 8a36f2b: The agent skill that `actions init` installs now tells coding agents what the runs on 0.1.4 tripped over: set both `http: { method: "GET" }` and `readOnly: true` on reads, use relative imports in actions so the CLI can load them, import hooks from a typed `createActionHooks<AppActions>()` module, install and provide TanStack Query for the React hooks, add `init`'s config line to the existing config instead of replacing it, and lock the app down before deploying (`authorize` on every action, `mcp.authenticate` on the route, no unguarded `hello` action).
- Release all public npm packages with a patch version bump.

## 0.1.9

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.8

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.7

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.6

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.5

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.4

### Patch Changes

- 7e18934: `toAiSdkTools()` now types every tool's input schema as a Standard Schema, so its result type-checks as AI SDK 6 and 7 tools. An action with a `toolSchema` or no schema now gets a schema that AI SDK 5, 6 and 7 all read, carrying the same JSON Schema the Anthropic and OpenAI exporters send, so the AI SDK no longer crashes on those actions and no longer ignores `toolSchema`.
- Release all public npm packages with a patch version bump.

## 0.1.3

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.2

### Patch Changes

- a28474e: `actions init` now prints its install hint for the project's own package manager (from `packageManager` in `package.json`, then the lockfile, then the command that ran it), so an npm, Yarn or Bun project gets `npm install`, `yarn add` or `bun add` instead of `pnpm add`.
- Release all public npm packages with a patch version bump.

## 0.1.1

### Patch Changes

- 9506dbd: Share recursive action file scanning (`@agent-native/actions/files`) and gateway stringified-argument coercion (`@agent-native/actions/contract`) between `@agent-native/actions` and `@agent-native/core`, fix real reactivity in Vue 3 and Svelte 5 action bindings, improve `init` next-step hints, and expand cross-framework test coverage.
- 7fb3c47: Add standalone `@agent-native/actions` package and share its portable action contract (`@agent-native/actions/contract`) with `@agent-native/core`.
- Release all public npm packages with a patch version bump.
