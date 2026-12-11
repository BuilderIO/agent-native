/**
 * Signup policies: an app's own code deciding who may create an account.
 *
 * With `AUTH_SIGNUP=app` an account is created only when a policy admits it.
 * In the other modes a policy can only narrow who the mode already admits.
 * With no policy registered, `open` and `invited` behave exactly as without
 * this module.
 */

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

const globals = globalThis as typeof globalThis & {
  __agentNativeSignupPolicies?: Map<string, SignupAdmissionPolicy>;
};
const policies: Map<string, SignupAdmissionPolicy> =
  (globals.__agentNativeSignupPolicies ??= new Map());

/**
 * Register a signup policy. Every registered policy is asked, and one refusal
 * refuses the account. A different policy under an id already taken throws,
 * except in development, where a reload replaces the first. Returns a function
 * that removes the policy.
 */
export function registerSignupAdmission(
  policy: SignupAdmissionPolicy,
): () => void {
  if (!policy.id) throw new Error("A signup policy needs an id.");
  const existing = policies.get(policy.id);
  if (
    existing &&
    existing !== policy &&
    process.env.NODE_ENV !== "development"
  ) {
    throw new Error(
      `Signup policy "${policy.id}" is already registered by another module.`,
    );
  }
  policies.set(policy.id, policy);
  return () => {
    if (policies.get(policy.id) === policy) policies.delete(policy.id);
  };
}

export function hasSignupPolicies(): boolean {
  return policies.size > 0;
}

export function clearSignupPoliciesForTests(): void {
  policies.clear();
}

const POLICY_TIMED_OUT = Symbol("signup-policy-timed-out");

async function askSignupPolicy(
  policy: SignupAdmissionPolicy,
  request: SignupAdmissionRequest,
): Promise<"admitted" | "refused" | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const decision = await Promise.race([
      Promise.resolve(policy.admit({ ...request })),
      new Promise<typeof POLICY_TIMED_OUT>((resolve) => {
        timer = setTimeout(
          () => resolve(POLICY_TIMED_OUT),
          SIGNUP_POLICY_TIMEOUT_MS,
        );
      }),
    ]);
    if (decision === POLICY_TIMED_OUT) {
      console.error(`[signup-policy] "${policy.id}" timed out`);
      return "refused";
    }
    if (decision === undefined) return undefined;
    const status: unknown = (decision as { status?: unknown } | null)?.status;
    if (status === "admitted" || status === "refused") return status;
    console.error(
      `[signup-policy] "${policy.id}" returned an invalid decision`,
    );
    return "refused";
  } catch (error) {
    console.error(`[signup-policy] "${policy.id}" failed`, error);
    return "refused";
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ask every registered policy about a new account. Undefined when none has an
 * opinion.
 */
export async function askSignupPolicies(
  request: SignupAdmissionRequest,
): Promise<"admitted" | "refused" | undefined> {
  let admitted = false;
  for (const policy of [...policies.values()]) {
    const answer = await askSignupPolicy(policy, request);
    if (answer === "refused") return "refused";
    if (answer === "admitted") admitted = true;
  }
  return admitted ? "admitted" : undefined;
}
