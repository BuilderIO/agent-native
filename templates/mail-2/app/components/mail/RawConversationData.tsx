import { useT } from "@agent-native/core/client/i18n";
import { useLayoutEffect, useRef, useState } from "react";

import { callInteractiveMailAction } from "../../lib/mail-action-hooks";

type ReadState = {
  scope: string;
  source: string;
  pending: boolean;
  error: string | null;
  retryAllowed: boolean;
};

/** Content belongs only to the mounted, selected conversation viewer. */
export function RawConversationData({
  accountEmail,
  threadId,
  actorKey,
  onClose,
  sample = false,
}: {
  accountEmail: string;
  threadId: string;
  actorKey: string;
  onClose: () => void;
  sample?: boolean;
}) {
  const t = useT();
  const runRead: () => Promise<unknown> = sample
    ? () =>
        callInteractiveMailAction(
          "get-sample-thread",
          { threadId },
          { method: "GET", retryUiCapability: false },
        )
    : () =>
        callInteractiveMailAction(
          "get-gmail-thread-data",
          { accountEmail, threadId },
          { method: "POST", uiOnly: true, retryUiCapability: false },
        );
  const read = useRef(runRead);
  read.current = runRead;
  const scope = JSON.stringify([actorKey, accountEmail, threadId]);
  const currentScope = useRef(scope);
  currentScope.current = scope;
  const generation = useRef(0);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<ReadState | null>(null);
  const current = state?.scope === scope ? state : null;

  useLayoutEffect(() => {
    const request = ++generation.current;
    const valid = () =>
      generation.current === request && currentScope.current === scope;
    setState({
      scope,
      source: "",
      pending: true,
      error: null,
      retryAllowed: false,
    });
    textarea.current?.focus();
    void (async () => {
      try {
        const result = await read.current();
        if (!valid()) return;
        const value =
          result && typeof result === "object"
            ? (result as {
                accountEmail?: unknown;
                threadId?: unknown;
                source?: unknown;
                messages?: unknown;
              })
            : null;
        const source =
          value && value.threadId === threadId
            ? sample
              ? Array.isArray(value.messages)
                ? JSON.stringify(result, null, 4)
                : null
              : typeof value.source === "string" &&
                  typeof value.accountEmail === "string" &&
                  value.accountEmail.toLowerCase() ===
                    accountEmail.toLowerCase()
                ? value.source
                : null
            : null;
        if (source === null) {
          setState({
            scope,
            source: "",
            pending: false,
            error: "invalid",
            retryAllowed: false,
          });
          return;
        }
        setState({
          scope,
          source,
          pending: false,
          error: null,
          retryAllowed: false,
        });
      } catch (error) {
        if (!valid()) return;
        const failure = error as {
          status?: unknown;
          actionMessage?: unknown;
        } | null;
        const denied = [401, 403, 409].includes(Number(failure?.status));
        setState({
          scope,
          source: "",
          pending: false,
          error:
            typeof failure?.actionMessage === "string" &&
            failure.actionMessage.trim()
              ? failure.actionMessage
              : "transport",
          retryAllowed: !denied,
        });
      }
    })();
    return () => {
      ++generation.current;
    };
  }, [scope, actorKey, accountEmail, threadId, attempt, sample]);

  useLayoutEffect(() => {
    if (current && !current.pending && !current.error)
      textarea.current?.select();
  }, [current]);

  const closeViewer = (event: React.KeyboardEvent) => {
    if (
      event.key !== "Escape" ||
      event.repeat ||
      event.nativeEvent.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    ++generation.current;
    setState(null);
    onClose();
  };

  return (
    <div
      className="mail-raw-conversation-data"
      aria-busy={current?.pending ?? true}
      onKeyDown={closeViewer}
    >
      <textarea
        ref={textarea}
        aria-label={t("mail.thread.rawDataLabel")}
        readOnly
        value={current?.source ?? ""}
      />
      {current?.error ? (
        <div role="alert" className="mail-raw-conversation-error">
          <p>
            {current.error === "invalid"
              ? t("mail.thread.rawDataInvalid")
              : current.error === "transport"
                ? t("mail.thread.rawDataTransport")
                : current.error}
          </p>
          {current.retryAllowed ? (
            <button
              type="button"
              disabled={current.pending}
              onClick={() => {
                if (current.pending) return;
                setAttempt((value) => value + 1);
              }}
            >
              {t("mail.inbox.tryAgain")}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
