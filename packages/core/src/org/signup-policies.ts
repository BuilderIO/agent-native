import { createPolicyRegistry } from "./policy-registry.js";

/** A request to create an account. */
export interface SignupAdmissionRequest {
  /** Lowercased and trimmed. Not proof of ownership: see `emailVerified`. */
  email: string;
  /**
   * Whether the signer has proved they own `email`. False for a password
   * sign-up, which is asked about before its verification email is sent, and
   * for enterprise SSO and cross-app sign-in, which don't report it here.
   */
  emailVerified: boolean;
  /** Whether an organization has invited `email` and is waiting for an answer. */
  hasPendingInvitation: boolean;
}

export type SignupAdmissionDecision =
  | { status: "admitted" }
  | { status: "refused" };

export interface SignupAdmissionPolicy {
  /** Stable id; registering a different policy under it throws. */
  id: string;
  /**
   * Admit or refuse a new account. Return undefined for no opinion. A throw,
   * or no answer within `SIGNUP_POLICY_TIMEOUT_MS`, refuses. One sign-up can
   * ask more than once, so this must not have side effects.
   */
  admit(
    request: SignupAdmissionRequest,
  ):
    | SignupAdmissionDecision
    | undefined
    | Promise<SignupAdmissionDecision | undefined>;
}

/** How long one policy may take before the sign-up is refused. */
export const SIGNUP_POLICY_TIMEOUT_MS = 5_000;

const policies = createPolicyRegistry<
  SignupAdmissionPolicy,
  SignupAdmissionRequest,
  "admitted"
>({
  label: "signup policy",
  globalKey: "__agentNativeSignupPolicies",
  grant: "admitted",
  timeoutMs: SIGNUP_POLICY_TIMEOUT_MS,
  decide: (policy, request) => policy.admit(request),
});

/**
 * Register a signup policy: an app's own code deciding who may create an
 * account. With `AUTH_SIGNUP=app` an account is created only when a policy
 * admits it; in the other modes a policy can only refuse people the mode admits.
 * Every registered policy is asked, and one refusal is enough.
 *
 * A different policy under an id already taken throws, except in development,
 * where a reload replaces the first. Returns a function that removes the policy.
 */
export function registerSignupAdmission(
  policy: SignupAdmissionPolicy,
): () => void {
  return policies.register(policy);
}

export function hasSignupPolicies(): boolean {
  return policies.has();
}

export function clearSignupPoliciesForTests(): void {
  policies.clearForTests();
}

/**
 * Ask every registered policy about a new account. Undefined when none has an
 * opinion.
 */
export function askSignupPolicies(
  request: SignupAdmissionRequest,
): Promise<"admitted" | "refused" | undefined> {
  return policies.ask(request);
}
