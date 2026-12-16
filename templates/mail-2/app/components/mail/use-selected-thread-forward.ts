import { useEffect, useRef, useState } from "react";

import type {
  InboxThreadDetailResult,
  InboxThreadMessage,
} from "../../../shared/thread-detail";

// Resolve content through the existing selection-scoped action query. A list
// preview is never sufficient to construct a forward.
export function useSelectedThreadForward(input: {
  identity: string | null;
  threadId: string | null;
  source: "gmail" | "sample" | undefined;
  enabled: boolean;
  composeOpen: boolean;
  selectionReady: boolean;
  selectionError: boolean;
  syncSelection: () => void | Promise<boolean>;
  load: () => Promise<{
    data?: InboxThreadDetailResult | undefined;
    error?: unknown;
  }>;
  open: (message: InboxThreadMessage) => void;
}) {
  const latest = useRef(input);
  latest.current = input;
  const context = JSON.stringify([
    input.identity,
    input.threadId,
    input.source,
    input.enabled,
    input.composeOpen,
  ]);
  const generation = useRef({ context, value: 0 });
  if (generation.current.context !== context)
    generation.current = { context, value: generation.current.value + 1 };
  const mounted = useRef(false);
  const active = useRef<{
    generation: number;
    started: boolean;
    syncing: boolean;
    selectionConfirmed: boolean;
  } | null>(null);
  const [state, setState] = useState({
    generation: -1,
    pending: false,
    error: false,
  });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      active.current = null;
    };
  }, []);
  const current = () =>
    mounted.current &&
    input.identity &&
    input.threadId &&
    input.enabled &&
    !input.composeOpen &&
    (input.source === "gmail" || input.source === "sample");
  const request = () => {
    if (!current() || active.current?.generation === generation.current.value)
      return;
    const attempt = {
      generation: generation.current.value,
      started: false,
      syncing: false,
      selectionConfirmed: false,
    };
    active.current = attempt;
    setState({ generation: attempt.generation, pending: true, error: false });
    if (
      input.source === "gmail" &&
      !input.selectionReady &&
      (!input.selectionError ||
        (state.generation === attempt.generation && state.error))
    ) {
      attempt.syncing = true;
      const finishSync = (ok: boolean | void) => {
        if (
          !mounted.current ||
          active.current !== attempt ||
          attempt.generation !== generation.current.value
        )
          return;
        attempt.syncing = false;
        if (ok === false) {
          active.current = null;
          setState({
            generation: attempt.generation,
            pending: false,
            error: true,
          });
          return;
        }
        attempt.selectionConfirmed = ok === true;
        setState({
          generation: attempt.generation,
          pending: true,
          error: false,
        });
      };
      try {
        const result = input.syncSelection();
        if (result && typeof result.then === "function")
          void result.then(finishSync, () => finishSync(false));
        else finishSync();
      } catch {
        finishSync(false);
      }
    }
  };
  useEffect(() => {
    const attempt = active.current;
    if (
      !attempt ||
      attempt.generation !== generation.current.value ||
      attempt.started
    )
      return;
    const finish = (error: boolean) => {
      if (
        mounted.current &&
        active.current === attempt &&
        attempt.generation === generation.current.value
      ) {
        active.current = null;
        setState({ generation: attempt.generation, pending: false, error });
      }
    };
    if (!current()) {
      finish(false);
      return;
    }
    if (attempt.syncing) return;
    if (
      input.source === "gmail" &&
      !input.selectionReady &&
      !attempt.selectionConfirmed
    ) {
      if (input.selectionError) finish(true);
      return;
    }
    attempt.started = true;
    const threadId = input.threadId;
    void Promise.resolve()
      .then(() => {
        if (
          !mounted.current ||
          active.current !== attempt ||
          attempt.generation !== generation.current.value
        )
          return null;
        return input.load();
      })
      .then((result) => {
        if (
          !mounted.current ||
          active.current !== attempt ||
          attempt.generation !== generation.current.value
        )
          return;
        if (!result || result.error || result.data?.threadId !== threadId)
          throw Error("Selected conversation content unavailable.");
        const messages =
          input.source === "gmail"
            ? result.data.messages.filter(
                (message) =>
                  !message.labelIds?.some(
                    (label) => label === "DRAFT" || label === "CHAT",
                  ),
              )
            : result.data.messages;
        const message = messages.at(-1);
        if (!message)
          throw Error("Selected conversation has no message to forward.");
        latest.current.open(message);
        finish(false);
      })
      .catch(() => finish(true));
  }, [
    context,
    input.selectionReady,
    input.selectionError,
    state.generation,
    state.pending,
    state,
  ]);
  const same = state.generation === generation.current.value;
  return {
    request,
    pending: same && state.pending,
    error: same && state.error,
  };
}
