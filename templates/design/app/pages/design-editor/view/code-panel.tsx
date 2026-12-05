import { useT } from "@agent-native/core/client/i18n";
import { Cross2Icon, ReloadIcon } from "@radix-ui/react-icons";
import type { SourceAnchor } from "@shared/app-frames";
import { findSourceFile } from "@shared/source-files";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import type { InteractSourceFiles } from "../domains/use-interact-source-files";

export function CodePanel({
  state,
  anchor,
  onClose,
  onRefresh,
}: {
  state: InteractSourceFiles;
  anchor: SourceAnchor | null;
  onClose: () => void;
  onRefresh: () => void;
}) {
  const t = useT();
  const [picked, setPicked] = useState<string | null>(null);
  const anchorFile = anchor?.file;
  useEffect(() => setPicked(null), [anchorFile]);

  const files = state.status === "ready" ? state.files : [];
  const anchored =
    anchorFile && state.status === "ready"
      ? findSourceFile(files, anchorFile)
      : null;
  const first = files.find((_file, index) => index === 0);
  const truncated = state.status === "ready" && state.truncated;
  const failedCount = state.status === "ready" ? state.failed : 0;
  const current =
    files.find((file) => file.path === picked) ?? anchored ?? first ?? null;
  const highlightLine =
    current && current === anchored ? (anchor?.line ?? null) : null;

  const lineRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    lineRef.current?.scrollIntoView({ block: "center" });
  }, [current?.path, highlightLine]);

  let body;
  if (state.status === "idle" || state.status === "loading") {
    body = (
      <div className="flex flex-col gap-2 p-3">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    );
  } else if (state.status === "error") {
    body = (
      <p role="alert" className="p-3 text-sm text-muted-foreground">
        {t("designEditor.codePanel.unreadable")}
      </p>
    );
  } else if (!current) {
    body = (
      <p className="p-3 text-sm text-muted-foreground">
        {t("designEditor.codePanel.empty")}
      </p>
    );
  } else {
    body = (
      <div className="min-h-0 flex-1 overflow-auto">
        {anchorFile && !anchored ? (
          <p className="border-b border-border p-3 text-sm text-muted-foreground">
            {t("designEditor.codePanel.notLoaded", { file: anchorFile })}
          </p>
        ) : null}
        <pre className="m-0 font-mono text-xs leading-5">
          {current.content.split("\n").map((text, index) => (
            <div
              key={index}
              ref={index + 1 === highlightLine ? lineRef : undefined}
              className={cn(
                "flex min-w-max",
                index + 1 === highlightLine && "bg-accent",
              )}
            >
              <span className="sticky left-0 w-12 shrink-0 select-none bg-background pr-3 text-right text-muted-foreground">
                {index + 1}
              </span>
              <code>{text || " "}</code>
            </div>
          ))}
        </pre>
        {truncated ? (
          <p className="border-t border-border p-3 text-sm text-muted-foreground">
            {t("designEditor.codePanel.truncated")}
          </p>
        ) : null}
        {failedCount > 0 ? (
          <p className="border-t border-border p-3 text-sm text-muted-foreground">
            {t("designEditor.codePanel.partial", { count: failedCount })}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <aside
      data-code-panel=""
      aria-label={t("designEditor.codePanel.title")}
      className="flex h-full min-h-0 w-[28rem] max-w-[45vw] flex-col border-l border-border bg-background"
    >
      <header className="flex items-center gap-1 border-b border-border p-2">
        {files.length > 0 && current ? (
          <Select value={current.path} onValueChange={setPicked}>
            <SelectTrigger size="sm" className="min-w-0 flex-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {files.map((file) => (
                <SelectItem key={file.path} value={file.path}>
                  {file.path}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span className="flex-1 truncate px-1 text-sm font-medium">
            {t("designEditor.codePanel.title")}
          </span>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("designEditor.codePanel.refresh")}
          onClick={onRefresh}
        >
          <ReloadIcon />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("designEditor.codePanel.close")}
          onClick={onClose}
        >
          <Cross2Icon />
        </Button>
      </header>
      {body}
    </aside>
  );
}
