import { useT } from "@agent-native/core/client/i18n";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { useState } from "react";

import { CopySnippet } from "./store-command";

const pageSize = 250;
function lineStyle(line: string) {
  if (
    line.startsWith("diff --git ") ||
    line.startsWith("--- ") ||
    line.startsWith("+++ ")
  )
    return "font-semibold bg-[var(--b-bg-raised)]";
  if (line.startsWith("@@"))
    return "bg-sky-500/10 text-[var(--b-text-secondary)]";
  if (line.startsWith("+")) return "bg-emerald-500/15";
  if (line.startsWith("-")) return "bg-rose-500/15";
  return "";
}

/** Display only the published text. Keep line breaks and whitespace intact on copy. */
export function ModChanges({ patch }: { patch: string }) {
  const t = useT();
  const [page, setPage] = useState(0);
  const lines = patch.split("\n");
  if (lines.at(-1) === "") lines.pop();
  const start = page * pageSize;
  const end = Math.min(start + pageSize, lines.length);
  const control =
    "inline-grid size-9 place-items-center rounded-md hover:bg-[var(--b-action-secondary-hover)] disabled:opacity-40 enabled:cursor-pointer";
  return (
    <>
      <div
        dir="ltr"
        className="flex items-center justify-between gap-2 border border-b-0 border-solid border-[var(--b-border-subtle)] rounded-t-lg px-3 py-1.5"
      >
        <code className="text-xs">
          {"changes.patch" /* i18n-ignore: filename */}
        </code>
        <CopySnippet
          label={t("common.copyCode")}
          value={patch}
          className="size-8! border-0!"
        />
      </div>
      <pre
        dir="ltr"
        tabIndex={0}
        key={page}
        aria-label={t("store.community.viewChanges")}
        className="m-0 min-h-0 overflow-auto overscroll-contain rounded-b-lg border border-solid border-[var(--b-border-subtle)] py-2 font-mono text-xs leading-5 text-start whitespace-pre-wrap wrap-anywhere select-text"
      >
        <code className="block w-full">
          {lines.slice(start, end).map((line, i) => (
            <span key={start + i} className={"block px-3 " + lineStyle(line)}>
              {line || " "}
            </span>
          ))}
        </code>
      </pre>
      {lines.length > pageSize && (
        <div className="flex items-center justify-end gap-2 pt-2 text-xs tabular-nums">
          <span dir="ltr">
            {start + 1}–{end} / {lines.length}
          </span>
          <button
            type="button"
            className={control}
            disabled={!page}
            onClick={() => setPage(page - 1)}
            aria-label={t("docs.previous")}
          >
            <IconChevronLeft className="rtl:rotate-180" size={18} aria-hidden />
          </button>
          <button
            type="button"
            className={control}
            disabled={end === lines.length}
            onClick={() => setPage(page + 1)}
            aria-label={t("docs.next")}
          >
            <IconChevronRight
              className="rtl:rotate-180"
              size={18}
              aria-hidden
            />
          </button>
        </div>
      )}
    </>
  );
}
