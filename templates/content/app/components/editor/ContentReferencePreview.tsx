import { useT } from "@agent-native/core/client/i18n";
import { parseContentSourceFile } from "@shared/content-source";
import { IconExternalLink, IconFileText } from "@tabler/icons-react";
import {
  lazy,
  Suspense,
  useContext,
  useMemo,
  type ContextType,
  type ReactNode,
} from "react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { useLocalSourceDocument } from "@/hooks/use-content-links";
import { useDocument } from "@/hooks/use-documents";
import { cn } from "@/lib/utils";
import {
  WorkingCopyPagesContext,
  openWorkingCopyPage,
} from "@/lib/working-copies";

import { DrawDiagramsContext } from "./draw-diagrams";

const ReadonlyReferenceEditor = lazy(async () => {
  const module = await import("./VisualEditor");
  return { default: module.VisualEditor };
});

const MAX_CONTENT_REFERENCE_PREVIEW_DEPTH = 1;

function trimSlashes(path: string) {
  return path.replace(/\\/g, "/").replace(/^\/+/, "").replace(/\/+$/, "");
}

function dirname(path: string) {
  const normalized = trimSlashes(path);
  const index = normalized.lastIndexOf("/");
  return index >= 0 ? normalized.slice(0, index) : "";
}

function normalizePathParts(path: string) {
  const parts: string[] = [];
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (parts.length === 0) return null;
      parts.pop();
      continue;
    }
    parts.push(part);
  }
  return parts.join("/");
}

export function resolveContentReferencePath(
  sourcePath: string | null | undefined,
  currentPath?: string | null,
) {
  if (typeof sourcePath !== "string" || !sourcePath.trim()) return null;
  const normalized = sourcePath.replace(/\\/g, "/").trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(normalized)) return null;
  const base =
    normalized.startsWith("./") || normalized.startsWith("../")
      ? dirname(currentPath ?? "")
      : "";
  return normalizePathParts(base ? `${base}/${normalized}` : normalized);
}

interface ContentReferencePreviewProps {
  sourcePath?: string | null;
  currentPath?: string | null;
  fromDocumentId?: string | null;
  title?: string | null;
  className?: string;
  referenceDepth?: number;
}

function ReferenceMessage({ children }: { children: ReactNode }) {
  return <div className="text-sm text-muted-foreground">{children}</div>;
}

function ReferenceFrame({
  resolvedPath,
  sourcePath,
  title,
  className,
  open,
  children,
}: {
  resolvedPath: string | null;
  sourcePath?: string | null | undefined;
  title: string;
  className?: string | undefined;
  open: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <section
      className={cn(
        "content-reference-preview my-4 rounded-md border border-dashed bg-muted/20 text-sm",
        className,
      )}
      data-content-reference={resolvedPath ?? sourcePath ?? ""}
    >
      <div className="flex min-h-10 items-center gap-2 border-b px-3 py-2">
        <IconFileText className="size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium text-foreground">{title}</div>
          <div className="truncate text-xs text-muted-foreground">
            {resolvedPath ?? sourcePath ?? t("editor.reference.pathMissing")}
          </div>
        </div>
        {open}
      </div>
      <div className="max-h-[520px] overflow-auto px-3 py-3">{children}</div>
    </section>
  );
}

function ReferenceBody({
  editorKey,
  documentId,
  body,
  resolvedPath,
  referenceDepth,
}: {
  editorKey: string;
  documentId?: string | undefined;
  body: string;
  resolvedPath: string;
  referenceDepth: number;
}) {
  const t = useT();
  const drawDiagrams = useContext(DrawDiagramsContext);
  if (referenceDepth >= MAX_CONTENT_REFERENCE_PREVIEW_DEPTH) {
    return (
      <ReferenceMessage>{t("editor.reference.nestedSkipped")}</ReferenceMessage>
    );
  }
  if (!body.trim()) {
    return <ReferenceMessage>{t("editor.reference.empty")}</ReferenceMessage>;
  }
  return (
    <Suspense
      fallback={
        <ReferenceMessage>{t("editor.reference.loading")}</ReferenceMessage>
      }
    >
      <ReadonlyReferenceEditor
        key={editorKey}
        {...(documentId ? { documentId } : {})}
        content={body}
        onChange={() => {}}
        editable={false}
        localFileMode
        localFilePath={resolvedPath}
        referenceDepth={referenceDepth + 1}
        drawDiagrams={drawDiagrams}
      />
    </Suspense>
  );
}

export function ContentReferencePreview(props: ContentReferencePreviewProps) {
  const workingCopy = useContext(WorkingCopyPagesContext);
  return workingCopy ? (
    <WorkingCopyReferencePreview {...props} workingCopy={workingCopy} />
  ) : (
    <SourceReferencePreview {...props} />
  );
}

function WorkingCopyReferencePreview({
  sourcePath,
  currentPath,
  title,
  className,
  referenceDepth = 0,
  workingCopy,
}: ContentReferencePreviewProps & {
  workingCopy: NonNullable<ContextType<typeof WorkingCopyPagesContext>>;
}) {
  const t = useT();
  const resolvedPath = useMemo(
    () => resolveContentReferencePath(sourcePath, currentPath),
    [currentPath, sourcePath],
  );
  const page = resolvedPath
    ? workingCopy.pages.find((candidate) => candidate.path === resolvedPath)
    : undefined;
  const isSelfReference =
    !!resolvedPath &&
    !!currentPath &&
    resolvedPath === trimSlashes(currentPath);
  return (
    <ReferenceFrame
      resolvedPath={resolvedPath}
      sourcePath={sourcePath}
      title={title?.trim() || page?.title || t("editor.reference.defaultTitle")}
      className={className}
      open={
        page ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="gap-1.5 px-2 text-xs"
            onClick={() => openWorkingCopyPage(workingCopy.folderId, page.path)}
          >
            <IconExternalLink className="size-3.5" />
            {t("editor.reference.open")}
          </Button>
        ) : null
      }
    >
      {!resolvedPath ? (
        <ReferenceMessage>{t("editor.reference.missingPath")}</ReferenceMessage>
      ) : isSelfReference ? (
        <ReferenceMessage>
          {t("editor.reference.selfReference")}
        </ReferenceMessage>
      ) : !page ? (
        <ReferenceMessage>{t("editor.reference.notFound")}</ReferenceMessage>
      ) : (
        <ReferenceBody
          editorKey={page.path}
          body={parseContentSourceFile(page.path, page.source).content}
          resolvedPath={resolvedPath}
          referenceDepth={referenceDepth}
        />
      )}
    </ReferenceFrame>
  );
}

function SourceReferencePreview({
  sourcePath,
  currentPath,
  fromDocumentId,
  title,
  className,
  referenceDepth = 0,
}: ContentReferencePreviewProps) {
  const t = useT();
  const resolvedPath = useMemo(
    () => resolveContentReferencePath(sourcePath, currentPath),
    [currentPath, sourcePath],
  );
  const sourceQuery = useLocalSourceDocument(resolvedPath, fromDocumentId);
  const document = sourceQuery.data;
  const documentQuery = useDocument(document?.documentId ?? null);
  const body = documentQuery.data?.content ?? "";
  const displayTitle =
    title?.trim() ||
    documentQuery.data?.title ||
    document?.title ||
    t("editor.reference.defaultTitle");
  const isSelfReference =
    !!resolvedPath &&
    !!currentPath &&
    resolvedPath === trimSlashes(currentPath);

  return (
    <ReferenceFrame
      resolvedPath={resolvedPath}
      sourcePath={sourcePath}
      title={displayTitle}
      className={className}
      open={
        document ? (
          <Button
            asChild
            size="sm"
            variant="ghost"
            className="gap-1.5 px-2 text-xs"
          >
            <Link to={`/page/${document.documentId}`}>
              <IconExternalLink className="size-3.5" />
              {t("editor.reference.open")}
            </Link>
          </Button>
        ) : null
      }
    >
      {!resolvedPath ? (
        <ReferenceMessage>{t("editor.reference.missingPath")}</ReferenceMessage>
      ) : isSelfReference ? (
        <ReferenceMessage>
          {t("editor.reference.selfReference")}
        </ReferenceMessage>
      ) : sourceQuery.isError ? (
        <ReferenceMessage>{t("editor.reference.loadError")}</ReferenceMessage>
      ) : sourceQuery.isLoading ? (
        <ReferenceMessage>{t("editor.reference.loading")}</ReferenceMessage>
      ) : !document ? (
        <ReferenceMessage>{t("editor.reference.notFound")}</ReferenceMessage>
      ) : documentQuery.isLoading ? (
        <ReferenceMessage>{t("editor.reference.loading")}</ReferenceMessage>
      ) : documentQuery.isError ? (
        <ReferenceMessage>{t("editor.reference.loadError")}</ReferenceMessage>
      ) : (
        <ReferenceBody
          editorKey={document.documentId}
          documentId={document.documentId}
          body={body}
          resolvedPath={resolvedPath}
          referenceDepth={referenceDepth}
        />
      )}
    </ReferenceFrame>
  );
}
