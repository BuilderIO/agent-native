import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";

/**
 * Shared, identity-only hand-off from the mounted summary surface to the
 * command palette. The registered entry carries no summary text: only the
 * already-scoped identity and a callback that reads the live summary at the
 * moment it is invoked.
 */
export type SummaryCopyEntry = {
  /** Opaque actor/org/account/connection identity of the registering surface. */
  scopeKey: string;
  threadId: string;
  /** Performs the write and resolves with the copy outcome. */
  copy: () => Promise<boolean>;
};

export type SummaryCopyCapability = {
  scopeKey: string;
  threadId: string;
  copy: () => Promise<boolean>;
};

export type SummaryCopyRegister = (entry: SummaryCopyEntry) => () => void;

const SummaryCopyRegisterContext = createContext<SummaryCopyRegister | null>(
  null,
);
const SummaryCopyCapabilityContext =
  createContext<SummaryCopyCapability | null>(null);

/**
 * Returns the registration function for the surrounding provider, or `null`
 * when rendered outside one so isolated summary surfaces stay inert.
 */
export function useSummaryCopyRegister(): SummaryCopyRegister | null {
  return useContext(SummaryCopyRegisterContext);
}

/**
 * Returns the copy capability exposed by the surrounding provider, or `null`
 * when none is registered for the active identity.
 */
export function useSummaryCopyCapability(): SummaryCopyCapability | null {
  return useContext(SummaryCopyCapabilityContext);
}

/**
 * Holds at most one registered summary copy capability and exposes it only
 * while the registered identity matches the exact active scope and thread.
 *
 * The provider never clears or rewrites the owner in a parent effect after a
 * child registers (children register first), so registration stays owned by
 * the entry itself. Invocation re-checks the live owner and committed
 * selection so a capability captured before an identity or thread switch can
 * never write afterwards.
 */
export function SummaryCopyProvider({
  scopeKey,
  threadId,
  children,
}: {
  scopeKey: string | null;
  threadId: string | null;
  children: ReactNode;
}) {
  const [owner, setOwner] = useState<Readonly<SummaryCopyEntry> | null>(null);
  const ownerRef = useRef<Readonly<SummaryCopyEntry> | null>(null);
  const selectionRef = useRef<{
    scopeKey: string | null;
    threadId: string | null;
  }>({ scopeKey, threadId });

  // Keep the committed selection readable at invocation time without touching
  // the owner, which its registering surface cleans up on its own.
  useLayoutEffect(() => {
    selectionRef.current = { scopeKey, threadId };
  }, [scopeKey, threadId]);

  const register = useCallback<SummaryCopyRegister>((entry) => {
    const bound = Object.freeze({
      scopeKey: entry.scopeKey,
      threadId: entry.threadId,
      copy: entry.copy,
    });
    ownerRef.current = bound;
    setOwner(bound);
    return () => {
      if (ownerRef.current === bound) ownerRef.current = null;
      // Each registration owns a detached record even when a caller reuses an
      // entry object. A late cleanup can only clear that registration.
      setOwner((current) => (current === bound ? null : current));
    };
  }, []);

  const visibleEntry =
    owner &&
    scopeKey !== null &&
    threadId !== null &&
    owner.scopeKey === scopeKey &&
    owner.threadId === threadId
      ? owner
      : null;

  const capability = useMemo<SummaryCopyCapability | null>(() => {
    if (!visibleEntry) return null;
    const captured = visibleEntry;
    return {
      scopeKey: captured.scopeKey,
      threadId: captured.threadId,
      copy: async () => {
        const active = selectionRef.current;
        if (ownerRef.current !== captured) return false;
        if (active.scopeKey !== captured.scopeKey) return false;
        if (active.threadId !== captured.threadId) return false;
        return captured.copy();
      },
    };
  }, [visibleEntry, ownerRef]);

  return (
    <SummaryCopyRegisterContext.Provider value={register}>
      <SummaryCopyCapabilityContext.Provider value={capability}>
        {children}
      </SummaryCopyCapabilityContext.Provider>
    </SummaryCopyRegisterContext.Provider>
  );
}
