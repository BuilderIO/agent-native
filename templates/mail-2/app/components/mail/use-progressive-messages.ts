import { useEffect, useState } from "react";

type Message = { id: string };

const IDLE_MATERIALIZE_BUDGET = 0;

function materialize<T extends Message>(
  messages: readonly T[],
  expanded: ReadonlySet<string>,
  existing: ReadonlySet<string>,
  budget: number,
) {
  const next = new Set(existing);
  const expandedIndex = messages.findIndex((message) =>
    expanded.has(message.id),
  );
  const anchor =
    expandedIndex < 0 ? Math.max(0, messages.length - 1) : expandedIndex;
  const order = messages
    .slice(anchor)
    .concat(messages.slice(0, anchor).reverse());
  let cost = 0;
  for (const message of order) {
    if (cost > budget) break;
    if (!next.has(message.id)) {
      next.add(message.id);
      cost += expanded.has(message.id) ? 2 : 1;
    }
  }
  return next;
}

export function useProgressiveMessages<T extends Message>(
  messages: readonly T[],
  threadId: string | undefined,
  expanded: ReadonlySet<string>,
) {
  const [state, setState] = useState(() => ({
    messages,
    threadId,
    ids: materialize(messages, expanded, new Set<string>(), 8),
  }));
  if (state.messages !== messages || state.threadId !== threadId) {
    const ids = materialize(
      messages,
      expanded,
      state.threadId === threadId
        ? new Set(
            messages
              .filter((message) => state.ids.has(message.id))
              .map((message) => message.id),
          )
        : new Set<string>(),
      8,
    );
    setState({ messages, threadId, ids });
  }
  useEffect(() => {
    if (state.ids.size >= messages.length) return;
    const advance = () =>
      setState((current) =>
        current.messages === messages && current.threadId === threadId
          ? {
              ...current,
              ids: materialize(
                messages,
                expanded,
                current.ids,
                IDLE_MATERIALIZE_BUDGET,
              ),
            }
          : current,
      );
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(advance);
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(advance, 0);
    return () => window.clearTimeout(id);
  }, [messages, threadId, expanded, state]);
  const expedite = () =>
    setState((current) =>
      current.ids.size >= messages.length
        ? current
        : { ...current, ids: new Set(messages.map((message) => message.id)) },
    );
  return {
    visibleMessages: messages.filter((message) => state.ids.has(message.id)),
    expedite,
  };
}
