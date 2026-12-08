// Shared by the CI change-scope classifier (which must run before install, so
// it imports only this dependency-free file) and scripts/mutation-changed.ts.

const MUTATION_SCOPE_PREFIX = "packages/core/src/";
const MUTATION_SCOPE_EXCLUDED_DIRS = [
  "packages/core/src/templates/",
  "packages/core/src/cli/",
] as const;

export function isMutationScopePath(path: string): boolean {
  if (!path.startsWith(MUTATION_SCOPE_PREFIX)) return false;
  if (!/\.(?:ts|tsx)$/u.test(path) || path.endsWith(".d.ts")) return false;
  const basename = path.slice(path.lastIndexOf("/") + 1);
  // `.test-d.ts` files hold compile-time proofs that never run.
  if (/\.(?:spec|test|test-d)\.[^/]+$/u.test(basename)) return false;
  // Test workers run in a child process Stryker's per-test coverage cannot
  // see, and fixtures and generated files have no behavior a spec can pin.
  // Harnesses are test code that the build excludes; specs run them.
  if (/\.(?:worker|fixtures?|generated|harness)\.tsx?$/u.test(basename)) {
    return false;
  }
  if (path.includes("/__fixtures__/")) return false;
  // Re-exports only: no behavior to mutate, so no spec could kill a mutant.
  if (
    [
      "packages/core/src/testing.ts",
      "packages/core/src/client/agentkit-chat/transport.ts",
      "packages/core/src/client/uploads/index.ts",
      "packages/core/src/staged-upload/index.ts",
      "packages/core/src/client/review/index.ts",
      "packages/core/src/review/suggestions/actions/reopen-resource-suggestion.ts",
    ].includes(path)
  )
    return false;
  return !MUTATION_SCOPE_EXCLUDED_DIRS.some((dir) => path.startsWith(dir));
}
