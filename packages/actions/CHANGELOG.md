# @agent-native/actions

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
