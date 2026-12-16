import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import type { SharedRichEditorProps } from "@agent-native/toolkit/editor";
import { useEffect, useRef, useState } from "react";

import type { BotWhisper, WhisperBot } from "../../../shared/bot-whisper";
import { runBotWhisper } from "./run-bot-whisper";

export type ComposeBotEditor = Parameters<
  NonNullable<SharedRichEditorProps["onEditorReady"]>
>[0];

type Reply = { id: string; text: string };

export function useComposeBotWhisper({
  editor,
  accountEmail,
  replyThreadId,
  subject,
}: {
  editor: ComposeBotEditor;
  accountEmail: string;
  replyThreadId: string | null;
  subject: string;
}) {
  const [asking, setAsking] = useState<WhisperBot | null>(null);
  const insertAt = useRef<number | null>(null);
  const [prompt, setPrompt] = useState("");
  const [running, setRunning] = useState(false);
  const [reply, setReply] = useState<Reply | null>(null);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const savedReply = useRef<string | null>(null);
  const draftKey = useRef(crypto.randomUUID());
  const threadId = replyThreadId
    ? `draft:thread:${replyThreadId}`
    : `draft:new:${draftKey.current}`;
  const createWhisper = useActionMutation<BotWhisper>("create-bot-whisper", {
    gcTime: 0,
    retry: false,
    errorNotification: "caller",
    skipActionQueryInvalidation: true,
  });
  const { mutateAsync: dismissWhisper } = useActionMutation(
    "dismiss-bot-whisper",
    {
      errorNotification: "caller",
      skipActionQueryInvalidation: true,
    },
  );
  const savedWhispers = useActionQuery<{ whispers: BotWhisper[] }>(
    "list-bot-whispers",
    { accountEmail, threadId },
    { enabled: false, method: "POST", gcTime: 0 },
  );

  useEffect(() => {
    const mapInsertPosition = ({
      transaction,
    }: {
      transaction: typeof editor.state.tr;
    }) => {
      if (transaction.docChanged && insertAt.current !== null) {
        const moved = transaction.mapping.mapResult(insertAt.current);
        insertAt.current = moved.deleted ? null : moved.pos;
      }
    };
    editor.on("transaction", mapInsertPosition);
    return () => {
      editor.off("transaction", mapInsertPosition);
    };
  }, [editor]);

  useEffect(
    () => () => {
      request.current += 1;
      if (savedReply.current) discardSaved(savedReply.current);
    },
    [accountEmail, threadId],
  );

  function begin(bot: WhisperBot, position: number) {
    request.current += 1;
    if (reply) discardSaved(reply.id);
    insertAt.current = position;
    setAsking(bot);
    setRunning(false);
    setPrompt("");
    setReply(null);
    setFailed(false);
  }

  function discardSaved(id: string) {
    if (savedReply.current === id) savedReply.current = null;
    void dismissWhisper({ accountEmail, threadId, id }).catch(() =>
      console.warn("Could not remove the private bot reply"),
    );
  }

  function close() {
    request.current += 1;
    if (reply) discardSaved(reply.id);
    setAsking(null);
    setRunning(false);
    setReply(null);
    editor.commands.focus();
  }

  async function ask() {
    if (!asking || !prompt.trim() || running) return;
    const turn = ++request.current;
    setRunning(true);
    setFailed(false);
    if (savedReply.current) discardSaved(savedReply.current);
    setReply(null);
    let savedId: string | null = null;
    try {
      const { id } = await createWhisper
        .mutateAsync({
          accountEmail,
          threadId,
          text: `@${asking.handle} ${prompt.trim()}`,
        })
        .finally(createWhisper.reset);
      savedId = id;
      if (turn !== request.current) return discardSaved(id);
      await runBotWhisper(id, {
        subject,
        draft: editor.getText({ blockSeparator: "\n" }),
      });
      if (turn !== request.current) return discardSaved(id);
      const result = await savedWhispers.refetch({ throwOnError: true });
      if (turn !== request.current) return discardSaved(id);
      const saved = result.data?.whispers.find((whisper) => whisper.id === id);
      if (!saved?.reply) throw new Error("The bot did not reply");
      savedReply.current = id;
      setReply({ id, text: saved.reply });
    } catch {
      if (savedId) discardSaved(savedId);
      if (turn === request.current) setFailed(true);
    } finally {
      if (turn === request.current) setRunning(false);
    }
  }

  function insert() {
    if (!asking || !reply || !editor.isEditable) return;
    const at = insertAt.current ?? editor.state.selection.from;
    const inserted = editor
      .chain()
      .focus()
      .insertContentAt(
        at,
        reply.text.split(/\n{2,}/).map((paragraph) => ({
          type: "paragraph",
          content: paragraph
            .split("\n")
            .flatMap((line, index) => [
              ...(index ? [{ type: "hardBreak" }] : []),
              ...(line ? [{ type: "text", text: line }] : []),
            ]),
        })),
      )
      .run();
    if (!inserted) return;
    discardSaved(reply.id);
    request.current += 1;
    setAsking(null);
    setReply(null);
  }

  const anchor = {
    current: {
      getBoundingClientRect: () => {
        const body = editor.view.dom.getBoundingClientRect();
        const caret = editor.view.coordsAtPos(
          insertAt.current ?? editor.state.selection.from,
        );
        return new DOMRect(
          body.left,
          caret.top,
          body.width,
          caret.bottom - caret.top,
        );
      },
    },
  };

  return {
    asking,
    begin,
    anchor,
    prompt,
    setPrompt,
    running,
    failed,
    reply: reply?.text ?? null,
    ask,
    insert,
    close,
  };
}
