import { useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

interface CodeViewResult {
  files: { path: string; size: number }[];
  skipped: { path: string; reason: string }[];
  file?: { path: string; content: string | null };
}

export function CodeViewDialog({
  designId,
  open,
  onOpenChange,
}: {
  designId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const [path, setPath] = useState<string | undefined>();
  const { data, error } = useActionQuery<CodeViewResult>(
    "read-builder-code",
    { designId, path },
    { enabled: open, retry: false, placeholderData: (prev) => prev },
  );

  const unavailable =
    (error as { errorCode?: string } | null)?.errorCode === "code_unavailable";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[70vh] max-w-4xl flex-col gap-3">
        <DialogHeader>
          <DialogTitle>{t("designEditor.code.title")}</DialogTitle>
        </DialogHeader>
        {error ? (
          <p className="text-sm text-muted-foreground">
            {unavailable
              ? t("designEditor.code.unavailable")
              : t("designEditor.code.loadError")}
          </p>
        ) : (
          <div className="flex min-h-0 flex-1 gap-3">
            <ul className="w-64 shrink-0 overflow-auto text-sm">
              {!data ? (
                Array.from({ length: 8 }, (_, i) => (
                  <li key={i} className="px-2 py-1">
                    <Skeleton className="h-4 w-full" />
                  </li>
                ))
              ) : !data.files.length && !data.skipped.length ? (
                <li className="px-2 py-1 text-muted-foreground">
                  {t("designEditor.code.empty")}
                </li>
              ) : (
                <>
                  {data.files.map((f) => (
                    <li key={f.path}>
                      <button
                        type="button"
                        onClick={() => setPath(f.path)}
                        aria-current={f.path === path}
                        className="w-full cursor-pointer truncate rounded px-2 py-1 text-start hover:bg-accent aria-[current=true]:bg-accent"
                      >
                        {f.path}
                      </button>
                    </li>
                  ))}
                  {data.skipped.map((f) => (
                    <li
                      key={f.path}
                      title={t("designEditor.code.notViewable")}
                      className="truncate px-2 py-1 text-muted-foreground"
                    >
                      {f.path}
                    </li>
                  ))}
                </>
              )}
            </ul>
            <div className="min-w-0 flex-1 overflow-auto rounded border bg-muted/30 p-3">
              {!path ? (
                <p className="text-sm text-muted-foreground">
                  {t("designEditor.code.select")}
                </p>
              ) : data?.file?.path !== path ? (
                <Skeleton className="h-full w-full" />
              ) : data.file.content === null ? (
                <p className="text-sm text-muted-foreground">
                  {t("designEditor.code.binary")}
                </p>
              ) : (
                <pre className="font-mono text-xs whitespace-pre">
                  {data.file.content}
                </pre>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
