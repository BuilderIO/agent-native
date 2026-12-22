import { useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@agent-native/toolkit/ui/base-ui/collapsible";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { ChevronRightIcon, CodeIcon } from "@radix-ui/react-icons";
import type { SourceAnchor } from "@shared/app-frames";
import { useState } from "react";

import { CodeViewDialog } from "@/components/design/CodeViewDialog";
import { cn } from "@/lib/utils";

import { PanelSection } from "./panel-primitives";

export const INSPECTOR_CODE_SECTION_ATTRIBUTE = "data-inspector-code-section";

const SNIPPET_CONTEXT_LINES = 1;

interface CodeFiles {
  files: { path: string; size: number }[];
  file?: { path: string; content: string | null };
}

export function sourceFileName(file: string): string {
  return file.split("/").pop() || file;
}

export function sourceChipLabel(anchor: SourceAnchor): string {
  return `${sourceFileName(anchor.file)}:${anchor.line}`;
}

export function matchSourcePath(
  paths: readonly string[],
  file: string,
): string | null {
  const wanted = file.replace(/^\.?\//, "");
  return (
    paths.find((path) => path === wanted) ??
    paths.find(
      (path) => wanted.endsWith(`/${path}`) || path.endsWith(`/${wanted}`),
    ) ??
    null
  );
}

export function snippetLines(
  content: string,
  line: number,
  context = SNIPPET_CONTEXT_LINES,
): { number: number; text: string }[] {
  const lines = content.split("\n");
  const start = Math.max(1, line - context);
  const end = Math.min(lines.length, line + context);
  const out: { number: number; text: string }[] = [];
  for (let number = start; number <= end; number += 1) {
    out.push({ number, text: lines[number - 1] ?? "" });
  }
  return out;
}

export interface CodeSectionProps {
  designId: string;
  anchor: SourceAnchor;
}

export function CodeSection({ designId, anchor }: CodeSectionProps) {
  const t = useT();
  const [fullCodeOpen, setFullCodeOpen] = useState(false);
  const list = useActionQuery<CodeFiles>(
    "read-builder-code",
    { designId },
    { retry: false },
  );
  const path = list.data
    ? matchSourcePath(
        list.data.files.map((file) => file.path),
        anchor.file,
      )
    : null;
  const file = useActionQuery<CodeFiles>(
    "read-builder-code",
    { designId, path: path ?? undefined },
    { enabled: Boolean(path), retry: false },
  );
  const loaded = file.data?.file;
  const content = loaded && loaded.path === path ? loaded.content : null;
  const location = `${path ?? anchor.file}:${anchor.line}`;
  const loading = list.isPending || (Boolean(path) && file.isPending);

  return (
    <div {...{ [INSPECTOR_CODE_SECTION_ATTRIBUTE]: "" }} className="@container">
      <PanelSection
        title={t("designEditor.codeSection.title")}
        actions={
          <Text
            as="span"
            textStyle="caption"
            color="gray"
            truncate
            title={anchor.file}
          >
            {t("designEditor.codeSection.from", {
              file: sourceFileName(anchor.file),
            })}
          </Text>
        }
      >
        <div className="flex flex-col gap-2">
          {loading ? (
            <div className="flex flex-col gap-1 rounded-md bg-surface-sunken p-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ) : content !== null ? (
            <pre
              data-inspector-code-snippet=""
              className="m-0 overflow-x-auto rounded-md bg-surface-sunken py-1 type-code"
            >
              {snippetLines(content, anchor.line).map((line) => (
                <div
                  key={line.number}
                  className={cn(
                    "flex min-w-max gap-2 px-2",
                    line.number === anchor.line &&
                      "bg-fill-brand-subtle shadow-[inset_2px_0_0_var(--color-fill-brand)]",
                  )}
                >
                  <span className="w-6 shrink-0 select-none text-end text-fg-subtle tabular-nums">
                    {line.number}
                  </span>
                  <code>{line.text || " "}</code>
                </div>
              ))}
            </pre>
          ) : (
            <Text as="p" textStyle="caption" color="gray">
              {list.isError || file.isError
                ? t("designEditor.code.loadError")
                : t("designEditor.codeSection.notInCode", {
                    file: anchor.file,
                  })}
            </Text>
          )}
          <Collapsible>
            <CollapsibleTrigger
              render={
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  color="gray"
                  className="group w-full justify-start"
                />
              }
            >
              <ChevronRightIcon
                aria-hidden="true"
                className="transition-transform duration-200 ease-out group-data-[panel-open]:rotate-90"
              />
              {t("designEditor.codeSection.developer")}
            </CollapsibleTrigger>
            <CollapsiblePanel className="flex flex-col gap-2 pt-1">
              <Text
                as="p"
                textStyle="caption"
                truncate
                title={location}
                className="font-mono"
              >
                {location}
              </Text>
              <div className="flex min-w-0 gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="soft"
                  color="gray"
                  data-inspector-code-full=""
                  disabled={!path}
                  className="min-w-0 flex-1"
                  onClick={() => setFullCodeOpen(true)}
                >
                  <CodeIcon aria-hidden="true" />
                  <span className="hidden truncate @[17rem]:inline">
                    {t("designEditor.codeSection.viewFullCode")}
                  </span>
                  <span className="truncate @[17rem]:hidden">
                    {t("designEditor.codeSection.fullCode")}
                  </span>
                </Button>
              </div>
            </CollapsiblePanel>
          </Collapsible>
        </div>
      </PanelSection>
      {path && fullCodeOpen ? (
        <CodeViewDialog
          designId={designId}
          open={fullCodeOpen}
          onOpenChange={setFullCodeOpen}
          initialPath={path}
        />
      ) : null}
    </div>
  );
}
