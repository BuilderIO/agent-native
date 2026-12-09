import type { StandardSchemaV1 } from "@standard-schema/spec";

type Issue = StandardSchemaV1.Issue & {
  code?: unknown;
  errors?: unknown;
};

/**
 * zod >=4.6 reports a union that no branch passes as one `invalid_union`
 * ("Invalid input") and nests each branch's issues under `errors`. Older zod
 * dropped a branch once one of its literal or enum keys failed, so when only
 * one branch had matching keys the caller got that branch's issues, the ones
 * it has to fix. This restores that: a union issue whose branches leave
 * exactly one with matching keys becomes that branch's issues; any other
 * union issue stays as zod reported it.
 */
export function flattenUnionIssues(
  issues: readonly StandardSchemaV1.Issue[],
): StandardSchemaV1.Issue[] {
  const out: StandardSchemaV1.Issue[] = [];
  for (const issue of issues as readonly Issue[]) {
    const branch =
      issue.code === "invalid_union" && Array.isArray(issue.errors)
        ? closestUnionBranch(issue.errors as Issue[][])
        : null;
    if (!branch) {
      out.push(issue);
      continue;
    }
    const base = issue.path ?? [];
    for (const nested of flattenUnionIssues(branch)) {
      out.push({ ...nested, path: [...base, ...(nested.path ?? [])] });
    }
  }
  return out;
}

function closestUnionBranch(branches: Issue[][]): Issue[] | null {
  const keyMatched = branches.filter(
    (branch) =>
      branch.length > 0 &&
      !branch.some(
        (issue) =>
          issue.code === "invalid_value" && (issue.path?.length ?? 0) <= 1,
      ),
  );
  return keyMatched.length === 1 ? (keyMatched.at(0) ?? null) : null;
}
