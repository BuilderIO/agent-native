import { createPolicyRegistry } from "./policy-registry.js";

/** A request to create an organization. */
export interface OrgCreationRequest {
  /** The confirmed address of the account that will own it, lowercased. */
  email: string;
}

export type OrgCreationDecision = { status: "allowed" } | { status: "refused" };

export interface OrgCreationPolicy {
  /** Stable id; registering a different policy under it throws. */
  id: string;
  /**
   * Allow or refuse a new organization. Return undefined for no opinion. A
   * throw, or no answer within `ORG_CREATION_POLICY_TIMEOUT_MS`, refuses. It is
   * asked whenever the app loads the account's organization details, and one
   * creation can ask more than once, so it must be fast and have no side effects.
   */
  allow(
    request: OrgCreationRequest,
  ): OrgCreationDecision | undefined | Promise<OrgCreationDecision | undefined>;
}

/** How long one policy may take before the creation is refused. */
export const ORG_CREATION_POLICY_TIMEOUT_MS = 5_000;

const policies = createPolicyRegistry<
  OrgCreationPolicy,
  OrgCreationRequest,
  "allowed"
>({
  label: "organization creation policy",
  globalKey: "__agentNativeOrgCreationPolicies",
  grant: "allowed",
  timeoutMs: ORG_CREATION_POLICY_TIMEOUT_MS,
  decide: (policy, request) => policy.allow(request),
});

/**
 * Register an organization creation policy: an app's own code deciding who may
 * create an organization. With `ORG_CREATION=restricted` an account with a
 * confirmed email creates one only when a policy allows it. The addresses in
 * `AUTH_BOOTSTRAP_ADMINS` are the rule only while no policy is registered: a
 * policy is asked about them too. Every registered policy is asked, and one
 * refusal is enough.
 *
 * A different policy under an id already taken throws, except in development,
 * where a reload replaces the first. Returns a function that removes the policy.
 */
export function registerOrgCreationPolicy(
  policy: OrgCreationPolicy,
): () => void {
  return policies.register(policy);
}

export function hasOrgCreationPolicies(): boolean {
  return policies.has();
}

export function clearOrgCreationPoliciesForTests(): void {
  policies.clearForTests();
}

/**
 * Ask every registered policy about a new organization. Undefined when none
 * has an opinion.
 */
export function askOrgCreationPolicies(
  request: OrgCreationRequest,
): Promise<"allowed" | "refused" | undefined> {
  return policies.ask(request);
}
