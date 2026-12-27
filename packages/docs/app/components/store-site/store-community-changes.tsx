import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useRef, useState } from "react";

import { CopySnippet } from "./store-command";

const maxBytes = 2 * 1024 * 1024;

async function readPatch(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    signal,
  });
  if (
    !response.ok ||
    !response.body ||
    Number(response.headers.get("content-length")) > maxBytes
  )
    throw new Error("Patch unavailable");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  let bytes = 0;
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new Error("Patch too large");
      text += decoder.decode(value, { stream: true });
    }
    if (!bytes) throw new Error("Empty patch");
    return text + decoder.decode();
  } finally {
    if (!signal.aborted) await reader.cancel();
  }
}

// Mounted only inside the open dialog. Keep both the editor and patch off the page.
export function ModChanges({ url }: { url: string }) {
  const t = useT();
  const label = t("store.community.viewChanges");
  const container = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [patch, setPatch] = useState<string | null>();
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(20_000),
    ]);
    let dispose: (() => void) | undefined;
    void Promise.all([import("./store-patch-editor"), readPatch(url, signal)])
      .then(([editor, text]) => {
        if (!container.current || controller.signal.aborted) return;
        dispose = editor.showPatch(container.current, text, label);
        setPatch(text);
      })
      .catch(() => {
        if (!controller.signal.aborted) setPatch(null);
        controller.abort();
      });
    return () => {
      controller.abort();
      dispose?.();
    };
  }, [url, attempt, label]);
  return (
    <>
      <div
        dir="ltr"
        className="flex min-h-11 items-center justify-between gap-2 border border-b-0 border-solid border-[var(--b-border-subtle)] rounded-t-lg px-3 py-1.5"
      >
        <code className="text-xs">
          {"changes.patch" /* i18n-ignore: filename */}
        </code>
        {patch && (
          <CopySnippet
            label={t("common.copyCode")}
            value={patch}
            className="size-8! border-0!"
          />
        )}
      </div>
      <div className="min-h-0 overflow-hidden rounded-b-lg border border-solid border-[var(--b-border-subtle)] text-sm">
        {patch === undefined && (
          <div role="status" className="p-4">
            {t("store.community.loadingChanges")}
          </div>
        )}
        {patch === null && (
          <div role="alert" className="p-4">
            {t("store.community.changesError")}{" "}
            <button
              type="button"
              className="cursor-pointer underline"
              onClick={() => {
                setPatch(undefined);
                setAttempt((n) => n + 1);
              }}
            >
              {t("store.community.retry")}
            </button>
          </div>
        )}
        <div dir="ltr" className="h-full min-h-0 text-start" ref={container} />
      </div>
    </>
  );
}
