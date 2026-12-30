import type { BlockRegistry } from "@agent-native/core/blocks/server";
import { useT } from "@agent-native/core/client/i18n";
import { serializeIconValue } from "@agent-native/core/icons";
import { BlockRegistryProvider } from "@agent-native/toolkit/app/blocks";
import { buildContentPublicDocumentPath } from "@shared/agent-readable";
import type { ContentLinkTarget } from "@shared/api";
import {
  contentBlockLinkPath,
  readBlockLink,
  withoutBlockLink,
} from "@shared/block-link";
import { visitBlocksFieldBlocks } from "@shared/blocks-field-identity";
import {
  CLIP_EMBED_BLOCK_TYPE,
  clipEmbedRecordingIdFromRaw,
} from "@shared/clip-embed-block";
import { interactiveHtmlFromNode } from "@shared/interactive-html";
import { linkCardDataFromRaw } from "@shared/link-card-block";
import { nfmToDoc, type PMNode } from "@shared/nfm";
import { registryBlockSpecByType } from "@shared/nfm-registry";
import type { PublicReaderContext } from "@shared/public-reader";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { publicContentBlockRegistry } from "@/blocks/publicBlockRegistry";
import { clipShareUrl } from "@/components/editor/clip-embed/use-clips-links";
import {
  LINK_CARD_APP_NAMES,
  linkCardDisplayUrl,
} from "@/components/editor/link-card/LinkCardBlock";
import { VisualEditor } from "@/components/editor/VisualEditor";

function piecesOf(node: PMNode): (string | PMNode)[] {
  if (interactiveHtmlFromNode(node)) return [node];
  if (node.type === "text") return [node.text ?? ""];
  if (node.type === "hardBreak") return ["\n"];
  const pieces: (string | PMNode)[] = [];
  for (const piece of (node.content ?? []).flatMap(piecesOf)) {
    const before = pieces[pieces.length - 1];
    if (typeof piece === "string" && typeof before === "string") {
      pieces[pieces.length - 1] = before + piece;
    } else {
      pieces.push(piece);
    }
  }
  return pieces;
}

function savedText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function RegistryBlockFallback({
  node,
  clipsAppUrl,
}: {
  node: PMNode;
  clipsAppUrl: string | null;
}) {
  const t = useT();
  const blockType = String(node.attrs?.blockType ?? "");
  const title = savedText(node.attrs?.title);
  const summary = savedText(node.attrs?.summary);
  const recordingId =
    blockType === CLIP_EMBED_BLOCK_TYPE
      ? clipEmbedRecordingIdFromRaw(node.attrs?.__raw)
      : null;
  const name = title ?? registryBlockSpecByType(blockType)?.label ?? blockType;
  const linkCard = linkCardDataFromRaw(node.attrs?.__raw);
  if (linkCard) {
    return (
      <a
        href={linkCard.url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 block rounded-lg border border-border px-3 py-2.5 no-underline"
      >
        <span className="block text-sm font-medium text-foreground">
          {LINK_CARD_APP_NAMES[linkCard.app]}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {linkCardDisplayUrl(linkCard.url)}
        </span>
      </a>
    );
  }
  return (
    <div className="mt-4 rounded-md border border-border px-3 py-2 text-base leading-7 text-muted-foreground">
      {recordingId && clipsAppUrl ? (
        <a
          href={clipShareUrl(clipsAppUrl, recordingId)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-foreground underline underline-offset-4"
        >
          {title ?? t("clipEmbed.openInClips")}
        </a>
      ) : (
        <span>{name}</span>
      )}
      {summary ? <p className="text-sm leading-6">{summary}</p> : null}
    </div>
  );
}

function InteractiveHtmlCaption({
  node,
  href,
}: {
  node: PMNode;
  href: string | undefined;
}) {
  const t = useT();
  const title =
    interactiveHtmlFromNode(node)?.title ??
    t("editor.interactiveHtml.untitled");
  return href ? (
    <a
      href={href}
      className="block text-foreground underline underline-offset-4"
    >
      {title}
    </a>
  ) : (
    <span className="block">{title}</span>
  );
}

function ServerRenderedBody({
  documentId,
  content,
  clipsAppUrl,
  blockIds,
  basePath,
}: {
  documentId: string;
  content: string;
  clipsAppUrl: string | null;
  blockIds: Record<string, string>;
  basePath: string;
}) {
  const doc = nfmToDoc(content);
  const hrefs = new Map<PMNode, string>();
  visitBlocksFieldBlocks(doc, (node, { path }) => {
    const id = interactiveHtmlFromNode(node) ? blockIds[path] : undefined;
    if (!id) return;
    const link = contentBlockLinkPath(documentId, id, { fullScreen: true });
    hrefs.set(node, `${basePath}${link}`);
  });
  const inline = (node: PMNode) =>
    piecesOf(node).map((piece, index) =>
      typeof piece === "string" ? (
        piece
      ) : (
        <InteractiveHtmlCaption
          key={index}
          node={piece}
          href={hrefs.get(piece)}
        />
      ),
    );
  return doc.content.map((node, index) => {
    if (interactiveHtmlFromNode(node)) {
      return (
        <div
          key={index}
          className="mt-4 rounded-md border border-border px-3 py-2 text-base leading-7 text-muted-foreground"
        >
          {inline(node)}
        </div>
      );
    }
    switch (node.type) {
      case "registryBlock":
        return (
          <RegistryBlockFallback
            key={index}
            node={node}
            clipsAppUrl={clipsAppUrl}
          />
        );
      case "heading":
        return (
          <h2
            key={index}
            className="mt-8 text-xl font-semibold text-foreground"
          >
            {inline(node)}
          </h2>
        );
      case "bulletList":
      case "orderedList":
      case "taskList": {
        const List = node.type === "orderedList" ? "ol" : "ul";
        return (
          <List
            key={index}
            className={`mt-4 ${node.type === "orderedList" ? "list-decimal" : "list-disc"} space-y-2 pl-6 text-base leading-7 text-muted-foreground`}
          >
            {(node.content ?? []).map((item, itemIndex) => (
              <li key={itemIndex}>{inline(item)}</li>
            ))}
          </List>
        );
      }
      default: {
        const pieces = piecesOf(node);
        if (!pieces.some((piece) => typeof piece !== "string" || piece.trim()))
          return null;
        return (
          <p
            key={index}
            className="mt-4 whitespace-pre-wrap text-base leading-7 text-muted-foreground"
          >
            {inline(node)}
          </p>
        );
      }
    }
  });
}

export function ReadOnlyMarkdownContent({
  documentId,
  content,
  clipsAppUrl,
  pageLinks,
  interactiveHtml,
  basePath,
  registry = publicContentBlockRegistry,
  drawInteractiveHtml = true,
}: {
  documentId: string;
  content: string;
  clipsAppUrl: string | null;
  pageLinks: PublicReaderContext["pageLinks"];
  interactiveHtml: PublicReaderContext["interactiveHtml"];
  basePath: string;
  registry?: BlockRegistry;
  /** Off, interactive HTML blocks show their source, with no Run. */
  drawInteractiveHtml?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const blockLink = useMemo(
    () => readBlockLink(location.search),
    [location.search],
  );
  const linkedBlockId =
    blockLink.blockId !== null &&
    interactiveHtml &&
    Object.values(interactiveHtml.blockIds).includes(blockLink.blockId)
      ? blockLink.blockId
      : null;
  const publicInteractiveHtml = useMemo(
    () => (interactiveHtml ? { ...interactiveHtml, documentId } : undefined),
    [documentId, interactiveHtml],
  );
  const closeBlockLink = useCallback(() => {
    if (!blockLink.fullScreen) return;
    void navigate(
      { search: withoutBlockLink(location.search), hash: location.hash },
      { replace: true, preventScrollReset: true },
    );
  }, [blockLink.fullScreen, location.hash, location.search, navigate]);
  const blockContext = useMemo(
    () => ({ dialect: "nfm" as const, documentId, canEdit: false }),
    [documentId],
  );
  const resolvePageLink = useMemo(() => {
    const targets = new Map(Object.entries(pageLinks));
    return (id: string): ContentLinkTarget | null => {
      const page = targets.get(id);
      return page
        ? {
            documentId: page.id,
            title: page.title,
            icon: serializeIconValue(page.icon),
          }
        : null;
    };
  }, [pageLinks]);
  const pageLinksKey = useMemo(() => JSON.stringify(pageLinks), [pageLinks]);
  const openPageLink = useCallback(
    (id: string) => {
      window.location.assign(
        `${basePath}${buildContentPublicDocumentPath(id)}`,
      );
    },
    [basePath],
  );

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <div className="content-editor">
        <ServerRenderedBody
          documentId={documentId}
          content={content}
          clipsAppUrl={clipsAppUrl}
          blockIds={interactiveHtml?.blockIds ?? {}}
          basePath={basePath}
        />
      </div>
    );
  }

  return (
    <BlockRegistryProvider registry={registry} ctx={blockContext}>
      <VisualEditor
        key={pageLinksKey}
        content={content}
        onChange={() => {}}
        editable={false}
        drawDiagrams={false}
        drawInteractiveHtml={drawInteractiveHtml}
        {...(publicInteractiveHtml && { publicInteractiveHtml })}
        linkedBlockId={linkedBlockId}
        linkedBlockFullScreen={blockLink.fullScreen}
        onFullScreenClosed={closeBlockLink}
        onOpenNotionPageLink={openPageLink}
        resolveNotionPageLink={resolvePageLink}
      />
    </BlockRegistryProvider>
  );
}
