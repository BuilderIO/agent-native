/**
 * App-registered policies asked in turn, each within a time limit: a throw, a
 * timeout or an unknown answer refuses, and one refusal is enough.
 */
export interface PolicyRegistry<Policy extends { id: string }, Request, Grant> {
  register(policy: Policy): () => void;
  has(): boolean;
  clearForTests(): void;
  ask(request: Request): Promise<Grant | "refused" | undefined>;
}

const TIMED_OUT = Symbol("policy-timed-out");

export function createPolicyRegistry<
  Policy extends { id: string },
  Request extends object,
  Grant extends string,
>(options: {
  /** Lowercase noun for errors and logs, e.g. "signup policy". */
  label: string;
  /** globalThis key, so a module loaded twice shares one registry. */
  globalKey: string;
  grant: Grant;
  timeoutMs: number;
  decide(policy: Policy, request: Request): unknown;
}): PolicyRegistry<Policy, Request, Grant> {
  const { label, grant, timeoutMs } = options;
  const logTag = `[${label.replace(/ /g, "-")}]`;
  const article = /^[aeiou]/i.test(label) ? "An" : "A";
  const globals = globalThis as unknown as Record<
    string,
    Map<string, Policy> | undefined
  >;
  const policies: Map<string, Policy> = (globals[options.globalKey] ??=
    new Map());

  async function askOne(
    policy: Policy,
    request: Request,
  ): Promise<Grant | "refused" | undefined> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const decision = await Promise.race([
        Promise.resolve(options.decide(policy, { ...request })),
        new Promise<typeof TIMED_OUT>((resolve) => {
          timer = setTimeout(() => resolve(TIMED_OUT), timeoutMs);
        }),
      ]);
      if (decision === TIMED_OUT) {
        console.error(`${logTag} "${policy.id}" timed out`);
        return "refused";
      }
      if (decision === undefined) return undefined;
      const status: unknown = (decision as { status?: unknown } | null)?.status;
      if (status === grant || status === "refused") {
        return status as Grant | "refused";
      }
      console.error(`${logTag} "${policy.id}" returned an invalid decision`);
      return "refused";
    } catch (error) {
      console.error(`${logTag} "${policy.id}" failed`, error);
      return "refused";
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    register(policy) {
      if (!policy.id) throw new Error(`${article} ${label} needs an id.`);
      const existing = policies.get(policy.id);
      if (
        existing &&
        existing !== policy &&
        process.env.NODE_ENV !== "development"
      ) {
        throw new Error(
          `${label.charAt(0).toUpperCase()}${label.slice(1)} "${policy.id}" is already registered by another module.`,
        );
      }
      policies.set(policy.id, policy);
      return () => {
        if (policies.get(policy.id) === policy) policies.delete(policy.id);
      };
    },
    has: () => policies.size > 0,
    clearForTests: () => policies.clear(),
    async ask(request) {
      let granted = false;
      for (const policy of [...policies.values()]) {
        const answer = await askOne(policy, request);
        if (answer === "refused") return "refused";
        if (answer === grant) granted = true;
      }
      return granted ? grant : undefined;
    },
  };
}
