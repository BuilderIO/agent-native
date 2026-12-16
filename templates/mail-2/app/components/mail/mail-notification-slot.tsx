import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/**
 * A single shared notice slot.
 *
 * The mail surface keeps at most one global notice visible: a newer notice
 * overwrites the one before it. This context reproduces that last-write-wins
 * behavior for the React notices that share a workspace corner without adding
 * markup or a layout box. The provider stores only the token of the notice
 * that currently owns the slot; it never stores notice content, callbacks or
 * prompts, so the owning component keeps rendering its own latest props.
 */
interface MailNotificationSlot {
  activeToken: object | null;
  claim: (token: object) => void;
  release: (token: object) => void;
}

const MailNotificationSlotContext = createContext<MailNotificationSlot | null>(
  null,
);

export function MailNotificationProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [activeToken, setActiveToken] = useState<object | null>(null);
  // Stable callbacks: consumers may re-render when the active token changes,
  // but their claim effects must not re-run, so they can never steal the slot
  // on an unrelated render.
  const claim = useCallback((token: object) => {
    setActiveToken((current) => (current === token ? current : token));
  }, []);
  // Identity-checked release: an old notice that unmounts late cannot clear a
  // notice that claimed the slot after it.
  const release = useCallback((token: object) => {
    setActiveToken((current) => (current === token ? null : current));
  }, []);
  const value = useMemo<MailNotificationSlot>(
    () => ({ activeToken, claim, release }),
    [activeToken, claim, release],
  );
  return (
    <MailNotificationSlotContext.Provider value={value}>
      {children}
    </MailNotificationSlotContext.Provider>
  );
}

/**
 * Claims `token` for as long as it is the latest notice in the slot.
 *
 * Returns whether this token currently owns the slot. Outside a provider the
 * hook reports visible so an isolated notice keeps its standalone behavior.
 * The token identity is expected to change only when the notice semantically
 * changes (message/role/className), never on callback or action changes.
 */
export function useMailNotificationSlot(token: object): boolean {
  const slot = useContext(MailNotificationSlotContext);
  const claim = slot?.claim;
  const release = slot?.release;
  useLayoutEffect(() => {
    if (!claim || !release) return;
    claim(token);
    return () => release(token);
  }, [claim, release, token]);
  if (!slot) return true;
  return slot.activeToken === token;
}
