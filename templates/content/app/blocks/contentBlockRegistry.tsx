import {
  BlockRegistry,
  type BlockReadProps,
  type BlockRenderContext,
  type NestedBlock,
} from "@agent-native/core/blocks/server";
import {
  sendToAgentChat,
  useAgentEngineConfigured,
} from "@agent-native/core/client/agent-chat";
import { useT } from "@agent-native/core/client/i18n";
import {
  BlockView,
  registerLibraryBlocks,
} from "@agent-native/toolkit/app/blocks";
import { BuilderSetupCard } from "@agent-native/toolkit/app/chat/chat/run-recovery";
import { useEffect, useRef, useState } from "react";

import { analyticsChartBlock } from "@/components/editor/analytics-chart/AnalyticsChartBlock";
import { clipEmbedBlock } from "@/components/editor/clip-embed/ClipEmbedBlock";
import { designScreenBlock } from "@/components/editor/design-screen/DesignScreenBlock";
import { formQuestionBlock } from "@/components/editor/form-canvas/FormQuestionBlock";
import { contentFormBlock } from "@/components/editor/form-inline/ContentFormBlock";
import { uploadImageFile } from "@/components/editor/image-upload";
import { linkCardBlock } from "@/components/editor/link-card/LinkCardBlock";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import { builderDocsBlocks } from "./BuilderDocsBlocks";
import {
  ContentBlockMarkdown,
  ContentBlockMarkdownEditor,
} from "./ContentBlockMarkdown";
import { inlineDatabaseBlock } from "./InlineDatabaseBlock";
import { linkedCollectionBlock } from "./LinkedCollectionBlock";
import { sourceComponentBlock } from "./SourceComponentBlock";

export const contentBlockRegistry = new BlockRegistry();

registerLibraryBlocks(contentBlockRegistry, {
  overrides: {
    table: { type: "table-block" },
    code: { empty: () => ({ code: "" }) },
    "code-tabs": {
      empty: () => ({
        tabs: [{ id: "tab-1", label: "file.ts", code: "" }],
      }),
    },
  },
});
for (const block of builderDocsBlocks) {
  contentBlockRegistry.register(block);
}
contentBlockRegistry.register(sourceComponentBlock);
contentBlockRegistry.register(inlineDatabaseBlock);
contentBlockRegistry.register(linkedCollectionBlock);
contentBlockRegistry.register(clipEmbedBlock);
contentBlockRegistry.register(analyticsChartBlock);
contentBlockRegistry.register(linkCardBlock);
contentBlockRegistry.register(designScreenBlock);
contentBlockRegistry.register(formQuestionBlock);
contentBlockRegistry.register(contentFormBlock);

// Blocks a working copy shows: each draws only the data in the file, with no
// request to Content and no relative URL, image or frame. Any other block,
// including one added later, shows a notice instead.
const WORKING_COPY_BLOCK_TYPES = new Set([
  "checklist",
  "table-block",
  "code",
  "code-tabs",
  "tabs",
  "columns",
  "callout",
  "mermaid",
  "api-endpoint",
  "openapi-spec",
  "data-model",
  "diff",
  "file-tree",
  "json-explorer",
  "annotated-code",
  "builder-text",
  "builder-code-block",
  "builder-code-snippets-v2",
  "builder-tabbed-content",
  "builder-symbol",
  "builder-raw-block",
]);

function WorkingCopyHiddenBlock({
  blockId,
}: Pick<BlockReadProps<unknown>, "blockId">) {
  const t = useT();
  return (
    <section
      data-block-id={blockId}
      data-working-copy-block-hidden
      className="an-block rounded-md border border-dashed bg-muted/20 px-3 py-3 text-sm text-muted-foreground"
    >
      {t("localFiles.workingCopyBlockHidden")}
    </section>
  );
}

export const workingCopyBlockRegistry = new BlockRegistry();
for (const spec of contentBlockRegistry.list()) {
  workingCopyBlockRegistry.register(
    WORKING_COPY_BLOCK_TYPES.has(spec.type)
      ? spec
      : { ...spec, Read: WorkingCopyHiddenBlock, Edit: WorkingCopyHiddenBlock },
  );
}

type ContentBlockRenderContext = BlockRenderContext & {
  documentId?: string | null;
  canEdit?: boolean;
};

export function createContentBlockRenderContext(options?: {
  documentId?: string | null;
  canEdit?: boolean;
  /** Keep images a block uploads private to its page, as the body's are. */
  privateImageUploads?: boolean;
  /** Draw nested blocks as a working copy does, with no uploads. */
  workingCopy?: boolean;
}): BlockRenderContext {
  const documentId = options?.documentId;
  const privateImageTarget =
    options?.privateImageUploads && documentId ? { documentId } : null;
  const ctx: ContentBlockRenderContext = {
    dialect: "nfm",
    documentId,
    canEdit: options?.canEdit,
    renderMarkdown: (markdown) => <ContentBlockMarkdown markdown={markdown} />,
    renderMarkdownEditor: ({ value, onChange, editable }) => (
      <ContentBlockMarkdownEditor
        value={value}
        onChange={onChange}
        editable={editable}
      />
    ),
    ...(options?.workingCopy
      ? {}
      : {
          uploadFile: async (file: File) => {
            const url = await uploadImageFile(file, privateImageTarget);
            return { url };
          },
        }),
    renderEditSurface: ({
      title,
      trigger,
      children,
      open,
      onOpenChange,
      variant,
      blockId,
      blockType,
      blockTitle,
      blockSummary,
      blockData,
    }) => {
      const compactMenu = variant === "menu";

      return (
        <Popover open={open} onOpenChange={onOpenChange}>
          <PopoverTrigger asChild>{trigger}</PopoverTrigger>
          <PopoverContent
            align="end"
            sideOffset={6}
            data-plan-interactive
            className={cn(
              "flex max-h-[70vh] overflow-auto",
              compactMenu
                ? "an-block-menu-popover w-80 flex-col gap-1 rounded-xl p-1"
                : "an-block-edit-popover w-96 flex-col gap-3",
            )}
          >
            {compactMenu ? (
              <>
                {children}
                {blockId && blockType ? (
                  <div className="mt-1 border-t border-border px-1.5 pt-2">
                    <div className="mb-1.5 text-xs font-medium text-muted-foreground">
                      Ask AI to edit
                    </div>
                    <ContentAiBlockAction
                      label={title}
                      blockId={blockId}
                      blockType={blockType}
                      blockTitle={blockTitle}
                      blockSummary={blockSummary}
                      blockData={blockData}
                      documentId={options?.documentId}
                    />
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 truncate text-sm font-semibold text-foreground">
                    {title}
                  </div>
                </div>
                {children}
              </>
            )}
          </PopoverContent>
        </Popover>
      );
    },
  };
  const registry = options?.workingCopy
    ? workingCopyBlockRegistry
    : contentBlockRegistry;
  ctx.renderBlock = ({ block, editing = false, onChange }) =>
    renderNestedContentBlock(registry, block, ctx, editing, onChange);
  return ctx;
}

function ContentAiBlockAction({
  label,
  blockId,
  blockType,
  blockTitle,
  blockSummary,
  blockData,
  documentId,
}: {
  label: string;
  blockId: string;
  blockType: string;
  blockTitle?: string;
  blockSummary?: string;
  blockData: unknown;
  documentId?: string | null;
}) {
  const agentEngine = useAgentEngineConfigured();
  const t = useT();
  const agentReady = agentEngine.state === "configured";

  const submitPrompt = (prompt: string) => {
    const trimmed = prompt.trim();
    if (!agentReady || !trimmed) return;
    sendToAgentChat({
      type: "content",
      submit: true,
      openSidebar: true,
      message: trimmed,
      context: [
        "The user is asking the agent to edit a focused structured block from the Content document editor popover.",
        documentId ? `Document id: ${documentId}` : null,
        `Document block id: ${blockId}`,
        `Document block type: ${blockType}`,
        blockTitle ? `Block title: ${blockTitle}` : null,
        blockSummary ? `Block summary: ${blockSummary}` : null,
        "",
        "Current block data:",
        fencedBlockData(blockData),
        "",
        "Patch the document's inline NFM/MDX block with this exact id. Use the Content app document editing actions, and patch only this block unless the user's instruction explicitly asks for a broader document change. Preserve existing block fields that the user did not ask to change.",
      ]
        .filter(Boolean)
        .join("\n"),
    });
  };

  return (
    <div className="flex flex-col gap-2">
      {agentEngine.state === "missing" ? (
        <BuilderSetupCard fullWidth layout="sidebar" />
      ) : agentEngine.state === "unavailable" ? (
        <div
          className="rounded-md border border-border bg-muted/50 px-2 py-1 text-[11px] text-muted-foreground"
          role="status"
        >
          {t("setup.providerStatusUnavailable")}
        </div>
      ) : null}
      <InlinePromptField
        placeholder="Describe a change…"
        ariaLabel={`Describe a change to ${label.toLowerCase()}`}
        onSubmit={submitPrompt}
        disabled={!agentReady && agentEngine.state !== "unknown"}
        submissionDisabled={!agentReady}
      />
    </div>
  );
}

function InlinePromptField({
  placeholder,
  ariaLabel,
  onSubmit,
  disabled,
  submissionDisabled,
}: {
  placeholder: string;
  ariaLabel?: string;
  onSubmit: (text: string) => void;
  disabled?: boolean;
  submissionDisabled?: boolean;
}) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [value]);

  const submit = () => {
    const trimmed = value.trim();
    if (!trimmed || submissionDisabled) return;
    onSubmit(trimmed);
    setValue("");
    if (ref.current) ref.current.style.height = "";
    ref.current?.blur();
  };

  return (
    <div
      data-plan-interactive
      className={cn(
        "relative inline-flex w-[290px] shrink-0 items-start overflow-hidden rounded-2xl border border-input bg-background shadow-sm transition-colors focus-within:border-ring",
        disabled && "pointer-events-none opacity-40",
      )}
    >
      <textarea
        ref={ref}
        rows={1}
        value={value}
        disabled={disabled}
        aria-label={ariaLabel}
        placeholder={placeholder}
        spellCheck={false}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            submit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
        className="max-h-[220px] w-full cursor-text resize-none bg-transparent py-1.5 pl-3 pr-8 text-xs leading-snug text-foreground outline-none placeholder:text-muted-foreground"
      />
      <kbd
        aria-hidden
        className="pointer-events-none absolute right-1.5 top-1.5 rounded border border-border bg-background/80 px-1 font-sans text-[10px] leading-tight text-muted-foreground opacity-60"
      >
        ⏎
      </kbd>
    </div>
  );
}

function fencedBlockData(value: unknown): string {
  try {
    return ["Block data:", "```json", JSON.stringify(value, null, 2), "```"]
      .filter(Boolean)
      .join("\n");
  } catch {
    return ["Block data:", "```text", String(value), "```"].join("\n");
  }
}

function renderNestedContentBlock(
  registry: BlockRegistry,
  block: NestedBlock,
  ctx: BlockRenderContext,
  editing: boolean,
  onChange?: (next: NestedBlock) => void,
) {
  if (block.type === "rich-text") {
    const currentData =
      block.data && typeof block.data === "object"
        ? (block.data as Record<string, unknown>)
        : {};
    const markdown =
      typeof (block.data as { markdown?: unknown } | null)?.markdown ===
      "string"
        ? ((block.data as { markdown: string }).markdown ?? "")
        : "";
    return editing ? (
      <ContentBlockMarkdownEditor
        value={markdown}
        editable
        onChange={(nextMarkdown) =>
          onChange?.({
            ...block,
            data: { ...currentData, markdown: nextMarkdown },
          })
        }
      />
    ) : (
      <ContentBlockMarkdown markdown={markdown} />
    );
  }

  const spec = registry.get(block.type);
  if (!spec) return null;
  return (
    <BlockView
      spec={spec}
      block={{
        id: block.id,
        title: block.title,
        summary: block.summary,
        data: block.data,
      }}
      editing={editing}
      editable
      onChange={
        onChange
          ? (nextData) => onChange({ ...block, data: nextData })
          : undefined
      }
      ctx={ctx}
    />
  );
}
