import { useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Dialog,
  DialogBody,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@agent-native/toolkit/ui/base-ui/dialog";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { CodeIcon } from "@radix-ui/react-icons";
import { useState } from "react";

interface CodeViewResult {
  files: { path: string; size: number }[];
  skipped: { path: string; reason: string }[];
  file?: { path: string; content: string | null };
}

export function CodeViewButton({ designId }: { designId: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton
        type="button"
        size="sm"
        variant="ghost"
        color="gray"
        aria-label={t("designEditor.code.menu")}
        title={t("designEditor.code.menu")}
        onClick={() => setOpen(true)}
      >
        <CodeIcon aria-hidden="true" />
      </IconButton>
      <CodeViewDialog designId={designId} open={open} onOpenChange={setOpen} />
    </>
  );
}

export function CodeViewDialog({
  designId,
  open,
  onOpenChange,
  initialPath,
}: {
  designId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialPath?: string;
}) {
  const t = useT();
  const [path, setPath] = useState<string | undefined>(initialPath);
  const { data, error } = useActionQuery<CodeViewResult>(
    "read-builder-code",
    { designId, path },
    { enabled: open, retry: false, placeholderData: (prev) => prev },
  );

  const unavailable =
    (error as { errorCode?: string } | null)?.errorCode === "code_unavailable";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="flex h-[70vh] max-w-4xl flex-col gap-3">
        <DialogHeader>
          <DialogTitle>{t("designEditor.code.title")}</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex min-h-0 flex-1">
          {error ? (
            <Text as="p" textStyle="body" color="gray">
              {unavailable
                ? t("designEditor.code.unavailable")
                : t("designEditor.code.loadError")}
            </Text>
          ) : (
            <div className="flex min-h-0 flex-1 gap-3">
              <ul className="w-64 shrink-0 overflow-auto">
                {!data ? (
                  Array.from({ length: 8 }, (_, i) => (
                    <li key={i} className="px-2 py-1">
                      <Skeleton className="h-4 w-full" />
                    </li>
                  ))
                ) : !data.files.length && !data.skipped.length ? (
                  <li className="px-2 py-1">
                    <Text as="span" textStyle="body" color="gray">
                      {t("designEditor.code.empty")}
                    </Text>
                  </li>
                ) : (
                  <>
                    {data.files.map((f) => (
                      <li key={f.path}>
                        <Button
                          type="button"
                          size="sm"
                          variant={f.path === path ? "soft" : "ghost"}
                          color="gray"
                          aria-current={f.path === path}
                          className="w-full justify-start"
                          onClick={() => setPath(f.path)}
                        >
                          <span className="truncate">{f.path}</span>
                        </Button>
                      </li>
                    ))}
                    {data.skipped.map((f) => (
                      <li
                        key={f.path}
                        title={t("designEditor.code.notViewable")}
                        className="truncate px-2 py-1"
                      >
                        <Text as="span" textStyle="body" color="gray">
                          {f.path}
                        </Text>
                      </li>
                    ))}
                  </>
                )}
              </ul>
              <div className="min-w-0 flex-1 overflow-auto rounded border border-border p-3">
                {!path ? (
                  <Text as="p" textStyle="body" color="gray">
                    {t("designEditor.code.select")}
                  </Text>
                ) : data?.file?.path !== path ? (
                  <Skeleton className="h-full w-full" />
                ) : data.file.content === null ? (
                  <Text as="p" textStyle="body" color="gray">
                    {t("designEditor.code.binary")}
                  </Text>
                ) : (
                  <pre className="font-mono whitespace-pre">
                    <Text as="span" textStyle="caption">
                      {data.file.content}
                    </Text>
                  </pre>
                )}
              </div>
            </div>
          )}
        </DialogBody>
      </DialogPopup>
    </Dialog>
  );
}
