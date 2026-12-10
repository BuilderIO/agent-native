import { friendlyTokenName } from "@agent-native/core/brand-kit";
// i18n-raw-literal-disable-file — new Design Studio panel; UI strings are localized when this feature is finalized in the follow-up PR.
import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@agent-native/toolkit/ui/base-ui/alert-dialog";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from "@agent-native/toolkit/ui/base-ui/empty";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  CaretSortIcon,
  ColorWheelIcon,
  ColumnSpacingIcon,
  CornerTopLeftIcon,
  DownloadIcon,
  GridIcon,
  LetterCaseCapitalizeIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  ShadowIcon,
} from "@radix-ui/react-icons";
import {
  groupDesignTokens,
  orderDesignTokens,
  tokenGroupForType,
  type DesignToken,
  type DesignTokenGroup,
  type DesignTokenGroupName,
  type DesignTokenType,
} from "@shared/design-token-types";
import { IconBrush } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";

import { LeftPanelHeader } from "@/components/design/editor/LeftPanelHeader";
import { LeftPanelSearchField } from "@/components/design/editor/LeftPanelSearchField";

import {
  DESIGN_TOKEN_IMPORT_MAX_FILENAME_CHARS,
  DESIGN_TOKEN_IMPORT_MAX_FILES,
  DESIGN_TOKEN_IMPORT_MAX_TOTAL_BYTES,
} from "../../../shared/design-token-import-limits";
import {
  TokensTree,
  tokenDisplayName,
  type TokenSort,
  type TokenSortKey,
} from "./TokensTree";

interface IndexDesignTokensResult {
  designId: string;
  tokenCount: number;
  groups: DesignTokenGroup[];
  tokens: DesignToken[];
}

interface ImportDesignTokensResult {
  designId: string;
  importedCount: number;
  filesAnalyzed: string[];
  rejectedCount?: number;
  skippedCount?: number;
  omittedTokenCount?: number;
  omittedFileCount?: number;
  readFailureCount?: number;
  resolvedCssVars?: Record<string, string>;
}

export function createEmptyFilesImportResult(
  designId: string,
  omittedFileCount: number,
  readFailureCount = 0,
): ImportDesignTokensResult {
  return {
    designId,
    importedCount: 0,
    filesAnalyzed: [],
    omittedFileCount,
    readFailureCount,
  };
}

export function getTokenImportStatus(result: {
  importedCount: number;
  rejectedCount?: number;
  skippedCount?: number;
  omittedTokenCount?: number;
  omittedFileCount?: number;
  readFailureCount?: number;
}): {
  key:
    | "designEditor.tokens.importedCount"
    | "designEditor.tokens.importedWithSkipped"
    | "designEditor.tokens.importedWithOmissions"
    | "designEditor.tokens.importedWithReadFailures"
    | "designEditor.tokens.importedWithReadFailuresAndOmissions"
    | "designEditor.tokens.noTokensFound";
  values?: {
    count: number;
    skipped?: number;
    omittedTokens?: number;
    omittedFiles?: number;
    readFailures?: number;
  };
} {
  const skippedCount = (result.skippedCount ?? 0) + (result.rejectedCount ?? 0);
  const readFailureCount = result.readFailureCount ?? 0;
  const omittedTokenCount = result.omittedTokenCount ?? 0;
  const omittedFileCount = result.omittedFileCount ?? 0;
  if (readFailureCount > 0) {
    if (skippedCount > 0 || omittedTokenCount > 0 || omittedFileCount > 0) {
      return {
        key: "designEditor.tokens.importedWithReadFailuresAndOmissions",
        values: {
          count: result.importedCount,
          skipped: skippedCount,
          omittedTokens: omittedTokenCount,
          omittedFiles: omittedFileCount,
          readFailures: readFailureCount,
        },
      };
    }
    return {
      key: "designEditor.tokens.importedWithReadFailures",
      values: { count: result.importedCount, readFailures: readFailureCount },
    };
  }
  if (omittedTokenCount > 0 || omittedFileCount > 0) {
    return {
      key: "designEditor.tokens.importedWithOmissions",
      values: {
        count: result.importedCount,
        skipped: skippedCount,
        omittedTokens: omittedTokenCount,
        omittedFiles: omittedFileCount,
      },
    };
  }
  if (skippedCount > 0) {
    return {
      key: "designEditor.tokens.importedWithSkipped",
      values: { count: result.importedCount, skipped: skippedCount },
    };
  }
  if (result.importedCount === 0) {
    return { key: "designEditor.tokens.noTokensFound" };
  }
  return {
    key: "designEditor.tokens.importedCount",
    values: { count: result.importedCount },
  };
}

interface TokenImportFile {
  filename: string;
  content: string;
}

export interface TokensPanelProps {
  designId: string;
  onTokensApplied?: (resolvedCssVars: Record<string, string>) => void;
}

export function isColorValue(value: string): boolean {
  const v = value.trim();
  return (
    /^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(v) ||
    /^rgba?\(/.test(v) ||
    /^hsla?\(/.test(v) ||
    /^oklch\(/.test(v) ||
    /^color\(/.test(v)
  );
}

export function normalizeCssVarName(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.startsWith("--") ? trimmed : `--${trimmed}`;
}

function groupLabel(group: DesignTokenGroupName): {
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (group) {
    case "color":
      return { label: "Colors", Icon: ColorWheelIcon };
    case "typography":
      return { label: "Typography", Icon: LetterCaseCapitalizeIcon };
    case "spacing":
      return { label: "Spacing & Layout", Icon: ColumnSpacingIcon };
    case "radius":
      return { label: "Radius", Icon: CornerTopLeftIcon };
    case "shadow":
      return { label: "Shadows & Effects", Icon: ShadowIcon };
    default:
      return { label: "Other", Icon: IconBrush };
  }
}

function HeaderMenuTrigger({
  label,
  icon,
  disabled,
}: {
  label: string;
  icon: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <MenuTrigger
            render={
              <IconButton
                type="button"
                variant="ghost"
                color="gray"
                aria-label={label}
                disabled={disabled}
                size="md"
              />
            }
          />
        }
      >
        {icon}
      </TooltipTrigger>
      <TooltipPopup>{label}</TooltipPopup>
    </Tooltip>
  );
}

type MenuTokenType = Exclude<DesignTokenType, "motion" | "other">;

const TOKEN_TYPE_MENU: MenuTokenType[][] = [
  ["color"],
  ["font-family", "font-weight", "font-size", "line-height", "letter-spacing"],
  ["spacing", "container", "breakpoint", "radius"],
  ["shadow", "opacity"],
];

function tokenTypeLabelKey(type: MenuTokenType): string {
  return `designEditor.tokens.types.${type.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())}`;
}

const DRAFT_DEFAULT_VALUES: Record<MenuTokenType, string> = {
  color: "#000000", // guard:allow-raw-color — starter token value, not UI styling
  "font-family": "Inter, sans-serif",
  "font-weight": "400",
  "font-size": "16px",
  "line-height": "1.5",
  "letter-spacing": "0em",
  spacing: "16px",
  container: "1200px",
  breakpoint: "768px",
  radius: "8px",
  shadow: "0 1px 2px rgb(0 0 0 / 0.1)", // guard:allow-raw-color — starter shadow value
  opacity: "0.5",
};

function nextDraftCssVar(type: MenuTokenType, taken: Set<string>): string {
  let n = 1;
  while (taken.has(`--${type}-${n}`)) n += 1;
  return `--${type}-${n}`;
}

function AddTokenMenu({
  onPick,
  disabled,
}: {
  onPick: (type: MenuTokenType) => void;
  /** Until the token list has loaded, a draft's default name could collide. */
  disabled: boolean;
}) {
  const t = useT();
  const label = t("designEditor.tokens.newToken");
  const pickedTypeRef = useRef<MenuTokenType | null>(null);
  return (
    <Menu>
      <HeaderMenuTrigger
        label={label}
        icon={<PlusIcon />}
        disabled={disabled}
      />
      <MenuPopup
        size="sm"
        align="end"
        finalFocus={() => {
          const type = pickedTypeRef.current;
          if (!type) return true;
          pickedTypeRef.current = null;
          onPick(type);
          return false;
        }}
      >
        {TOKEN_TYPE_MENU.map((section, index) => (
          <div key={section[0]}>
            {index > 0 && <MenuSeparator />}
            {section.map((type) => (
              <MenuItem
                key={type}
                onClick={() => {
                  pickedTypeRef.current = type;
                }}
              >
                {t(tokenTypeLabelKey(type))}
              </MenuItem>
            ))}
          </div>
        ))}
      </MenuPopup>
    </Menu>
  );
}

type TokenImportRequest =
  | {
      source: "files";
      files: TokenImportFile[];
      omittedFileCount: number;
      readFailureCount: number;
    }
  | { source: "paste"; text: string }
  | { source: "current-design" };

function SortTokensMenu({
  sort,
  onSortChange,
}: {
  sort: TokenSort;
  onSortChange: (sort: TokenSort) => void;
}) {
  const t = useT();
  return (
    <Menu>
      <HeaderMenuTrigger
        label={t("designEditor.tokens.sort.label")}
        icon={<CaretSortIcon />}
      />
      <MenuPopup size="sm" align="end">
        <MenuRadioGroup
          value={sort.by}
          onValueChange={(by) =>
            onSortChange({ ...sort, by: by as TokenSortKey })
          }
        >
          {(["stored", "name", "value", "type"] as const).map((by) => (
            <MenuRadioItem key={by} value={by}>
              {t(`designEditor.tokens.sort.${by}`)}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuRadioGroup
          value={sort.direction}
          onValueChange={(direction) =>
            onSortChange({ ...sort, direction: direction as "asc" | "desc" })
          }
        >
          <MenuRadioItem value="asc" disabled={sort.by === "stored"}>
            {t("designEditor.tokens.sort.asc")}
          </MenuRadioItem>
          <MenuRadioItem value="desc" disabled={sort.by === "stored"}>
            {t("designEditor.tokens.sort.desc")}
          </MenuRadioItem>
        </MenuRadioGroup>
      </MenuPopup>
    </Menu>
  );
}

interface ImportTokensMenuProps {
  onImport: (request: TokenImportRequest) => Promise<ImportDesignTokensResult>;
  isPending: boolean;
}

const DTCG_ACCEPT = ".json,.tokens";
const CSS_OR_TAILWIND_ACCEPT =
  ".css,.scss,.less,.js,.cjs,.mjs,.jsx,.ts,.tsx,.html,.htm,.md,.mdx,.txt";

function ImportTokensMenu({ onImport, isPending }: ImportTokensMenuProps) {
  const t = useT();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const runImport = async (
    request: TokenImportRequest | (() => Promise<TokenImportRequest>),
  ) => {
    const id = toast.add({
      type: "loading",
      title: t("designEditor.tokens.importing"),
      timeout: 0,
    });
    try {
      const result = await onImport(
        typeof request === "function" ? await request() : request,
      );
      const status = getTokenImportStatus(result);
      const message = status.values
        ? t(status.key, status.values)
        : t(status.key);
      if (result.importedCount > 0) {
        toast.add({ type: "success", title: message, id });
      } else {
        toast.add({ type: "error", title: message, id });
      }
    } catch (error) {
      toast.add({
        type: "error",
        title: t("designEditor.tokens.importFailed", {
          message: error instanceof Error ? error.message : String(error),
        }),
        id,
      });
    }
  };

  // One hidden input serves both file items, so `accept` is set on the node
  // right before click() rather than rendered as a prop.
  const pickFiles = (accept: string) => {
    const input = fileInputRef.current;
    if (!input) return;
    input.accept = accept;
    input.click();
  };

  const pasteFromClipboard = async () => {
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      toast.add({
        type: "error",
        title: t("designEditor.tokens.clipboardBlocked"),
      });
      return;
    }
    if (!text.trim()) {
      toast.add({
        type: "error",
        title: t("designEditor.tokens.clipboardEmpty"),
      });
      return;
    }
    void runImport({ source: "paste", text });
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = snapshotImportFiles(event.currentTarget);
    if (files.length === 0) return;
    void runImport(async () => ({
      source: "files",
      ...(await readImportFiles(files)),
    }));
  };

  return (
    <>
      <Menu>
        <HeaderMenuTrigger
          label={t("designEditor.tokens.import")}
          icon={<DownloadIcon />}
        />
        <MenuPopup size="sm" align="end">
          <MenuItem disabled={isPending} onClick={() => pickFiles(DTCG_ACCEPT)}>
            {t("designEditor.tokens.importDtcg")}
          </MenuItem>
          <MenuItem
            disabled={isPending}
            onClick={() => pickFiles(CSS_OR_TAILWIND_ACCEPT)}
          >
            {t("designEditor.tokens.importCssOrTailwind")}
          </MenuItem>
          <MenuItem
            disabled={isPending}
            onClick={() => void pasteFromClipboard()}
          >
            {t("designEditor.tokens.importClipboard")}
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            disabled={isPending}
            onClick={() => void runImport({ source: "current-design" })}
          >
            {t("designEditor.tokens.importFromDesign")}
          </MenuItem>
        </MenuPopup>
      </Menu>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />
    </>
  );
}

export function snapshotImportFiles(
  input: Pick<HTMLInputElement, "files" | "value">,
): File[] {
  const files = Array.from(input.files ?? []);
  input.value = "";
  return files;
}

export async function readImportFiles(selectedFiles: File[]): Promise<{
  files: TokenImportFile[];
  omittedFileCount: number;
  readFailureCount: number;
}> {
  const selected = selectedFiles.slice(0, DESIGN_TOKEN_IMPORT_MAX_FILES);
  const files: TokenImportFile[] = [];
  const encoder = new TextEncoder();
  let readBytes = 0;
  let contentBytes = 0;
  let omittedFileCount = selectedFiles.length - selected.length;
  let readFailureCount = 0;

  for (const file of selected) {
    const relativePath =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
      file.name;
    let filename = relativePath.trim();
    if (filename.length > DESIGN_TOKEN_IMPORT_MAX_FILENAME_CHARS) {
      filename = file.name.trim();
    }
    if (!filename || filename.length > DESIGN_TOKEN_IMPORT_MAX_FILENAME_CHARS) {
      omittedFileCount += 1;
      continue;
    }

    if (
      !Number.isSafeInteger(file.size) ||
      file.size < 0 ||
      readBytes + file.size > DESIGN_TOKEN_IMPORT_MAX_TOTAL_BYTES
    ) {
      omittedFileCount += 1;
      continue;
    }

    let content: string;
    try {
      content = await file.text();
    } catch {
      readFailureCount += 1;
      continue;
    }
    const encodedSize = encoder.encode(content).byteLength;
    if (contentBytes + encodedSize > DESIGN_TOKEN_IMPORT_MAX_TOTAL_BYTES) {
      omittedFileCount += 1;
      continue;
    }

    readBytes += file.size;
    contentBytes += encodedSize;
    if (content.length === 0) continue;
    files.push({
      filename,
      content,
    });
  }

  return {
    files,
    omittedFileCount,
    readFailureCount,
  };
}

export function TokensPanel({ designId, onTokensApplied }: TokensPanelProps) {
  const t = useT();

  const { data, isLoading, refetch } = useActionQuery<IndexDesignTokensResult>(
    "index-design-tokens",
    { designId, compact: true },
  );

  const queryClient = useQueryClient();
  const tokensQueryKey = [
    "action",
    "index-design-tokens",
    { designId, compact: true },
  ];
  const applyMutation = useActionMutation("apply-design-token-edit");
  const importMutation = useActionMutation("import-design-tokens");
  const starterMutation = useActionMutation("apply-starter-tokens");
  const renameMutation = useActionMutation("rename-design-token");
  const deleteMutation = useActionMutation("delete-design-token");
  const [deleteTarget, setDeleteTarget] = useState<{
    cssVar: string;
    message: string;
  } | null>(null);

  const designIdRef = useRef(designId);
  designIdRef.current = designId;

  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [sort, setSort] = useState<TokenSort>({
    by: "stored",
    direction: "asc",
  });

  const applyTokenEdits = (
    edits: { cssVar: string; value: string; type?: DesignTokenType }[],
    onError: (error: Error) => void,
  ) => {
    const requestDesignId = designId;
    // mutateAsync, not mutate(vars, callbacks): per-call callbacks only fire
    // for the latest call, so an earlier save failing while a newer one is in
    // flight would skip its rollback.
    applyMutation
      .mutateAsync({
        designId,
        edits,
      })
      .then(
        (result) => {
          if (designIdRef.current !== requestDesignId) return;
          void refetch();
          const r = result as { resolvedCssVars?: Record<string, string> };
          if (r?.resolvedCssVars && onTokensApplied) {
            onTokensApplied(r.resolvedCssVars);
          }
        },
        (error: unknown) => {
          if (designIdRef.current !== requestDesignId) return;
          onError(error instanceof Error ? error : new Error(String(error)));
        },
      );
  };

  const commitTokenColor = async (cssVar: string, value: string) => {
    const requestDesignId = designId;
    let result: { resolvedCssVars?: Record<string, string> };
    try {
      result = (await applyMutation.mutateAsync({
        designId,
        edits: [{ cssVar, value }],
      })) as { resolvedCssVars?: Record<string, string> };
    } catch (error) {
      reportWriteFailure(error);
      // Rethrow so TokenColorPicker still resets its preview and logs.
      throw error;
    }
    if (designIdRef.current !== requestDesignId) return;
    await refetch();
    if (result?.resolvedCssVars && onTokensApplied) {
      onTokensApplied(result.resolvedCssVars);
    }
  };

  const commitValue = (cssVar: string, value: string) => {
    applyTokenEdits([{ cssVar, value }], (error) => reportWriteFailure(error));
  };

  const patchTokens = (update: (tokens: DesignToken[]) => DesignToken[]) =>
    queryClient.setQueryData<IndexDesignTokensResult>(
      tokensQueryKey,
      (current) => {
        if (!current) return current;
        const tokens = update(current.tokens);
        return {
          ...current,
          tokenCount: tokens.length,
          groups: groupDesignTokens(tokens),
          tokens,
        };
      },
    );

  const reorderMutation = useActionMutation<
    { cssVars: string[] },
    { designId: string; cssVars: string[] }
  >("reorder-design-tokens", {
    scope: { id: `token-order:${designId}` },
    beforeInvalidate: ({ cssVars }) =>
      patchTokens((tokens) => orderDesignTokens(tokens, cssVars)),
    onError: (error) => {
      reportWriteFailure(error);
      void refetch();
    },
  });
  const pendingOrder =
    reorderMutation.isPending && reorderMutation.variables.designId === designId
      ? reorderMutation.variables.cssVars
      : undefined;
  const orderedTokens = useMemo(
    () =>
      data && pendingOrder
        ? orderDesignTokens(data.tokens, pendingOrder)
        : data?.tokens,
    [data, pendingOrder],
  );
  const reorderTokens = (visible: readonly string[]) => {
    if (!orderedTokens) return;
    const shown = new Set(visible);
    const names = visible.values();
    const cssVars: string[] = [];
    let changed = false;
    for (const { cssVar } of orderedTokens) {
      if (!shown.has(cssVar)) {
        cssVars.push(cssVar);
        continue;
      }
      const next = names.next();
      if (next.done) return;
      cssVars.push(next.value);
      if (next.value !== cssVar) changed = true;
    }
    if (!names.next().done) return;
    setSort({ by: "stored", direction: "asc" });
    if (!changed) return;
    reorderMutation.mutate({ designId, cssVars });
  };

  const renameToken = async (cssVar: string, nextName: string) => {
    const to = `--${nextName}`;
    void queryClient.cancelQueries({ queryKey: tokensQueryKey, exact: true });
    patchTokens((tokens) =>
      tokens.map((token) =>
        token.cssVar === cssVar
          ? { ...token, cssVar: to, name: friendlyTokenName(to) }
          : token,
      ),
    );
    try {
      await renameMutation.mutateAsync({ designId, from: cssVar, to });
    } catch (error) {
      toast.add({
        type: "error",
        title: t("designEditor.tokens.renameFailed", {
          message: error instanceof Error ? error.message : String(error),
        }),
      });
    }
    void refetch();
  };

  const duplicateTokens = (originals: readonly DesignToken[]) => {
    const taken = new Set((data?.tokens ?? []).map((entry) => entry.cssVar));
    const copies = originals.map(({ cssVar: original, type, value }) => {
      let cssVar = `${original}-copy`;
      for (let n = 2; taken.has(cssVar); n += 1)
        cssVar = `${original}-copy-${n}`;
      taken.add(cssVar);
      return { cssVar, type, value };
    });
    patchTokens((tokens) => [
      ...tokens,
      ...copies.map((copy) => ({
        ...copy,
        name: friendlyTokenName(copy.cssVar),
        source: "Current design",
      })),
    ]);
    applyTokenEdits(copies, (error) => {
      const failed = new Set(copies.map((copy) => copy.cssVar));
      patchTokens((tokens) =>
        tokens.filter((token) => !failed.has(token.cssVar)),
      );
      reportWriteFailure(error);
    });
  };

  const deleteToken = async (cssVar: string, force: boolean) => {
    try {
      await deleteMutation.mutateAsync({
        designId,
        cssVar,
        ...(force ? { force } : {}),
      });
      patchTokens((tokens) =>
        tokens.filter((token) => token.cssVar !== cssVar),
      );
      void refetch();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!force && /is used in/.test(message)) {
        setDeleteTarget({ cssVar, message });
        return;
      }
      toast.add({
        type: "error",
        title: t("designEditor.tokens.deleteFailed", { message }),
      });
    }
  };

  const addToken = (type: MenuTokenType) => {
    const taken = new Set((data?.tokens ?? []).map((token) => token.cssVar));
    const cssVar = nextDraftCssVar(type, taken);
    const value = DRAFT_DEFAULT_VALUES[type];
    setSearch("");
    setSearchOpen(false);
    void queryClient.cancelQueries({ queryKey: tokensQueryKey, exact: true });
    patchTokens((tokens) => [
      ...tokens,
      {
        name: friendlyTokenName(cssVar),
        cssVar,
        value,
        type,
        source: "Current design",
      },
    ]);
    setRenamingId(cssVar);
    applyTokenEdits([{ cssVar, value, type }], (error) => {
      patchTokens((tokens) =>
        tokens.filter((token) => token.cssVar !== cssVar),
      );
      void refetch();
      toast.add({
        type: "error",
        title: t("designEditor.tokens.addFailed", { message: error.message }),
      });
    });
  };

  const importTokens = async (
    request: TokenImportRequest,
  ): Promise<ImportDesignTokensResult> => {
    if (request.source === "files" && request.files.length === 0) {
      return createEmptyFilesImportResult(
        designId,
        request.omittedFileCount,
        request.readFailureCount,
      );
    }
    const requestDesignId = designId;
    const response = (await importMutation.mutateAsync(
      request.source === "files"
        ? { designId, source: "files", files: request.files }
        : { designId, ...request },
    )) as ImportDesignTokensResult;
    // Files the browser skipped or could not read never reach the server, so
    // their counts are added to its result for the status message.
    const result =
      request.source === "files"
        ? {
            ...response,
            omittedFileCount:
              (response.omittedFileCount ?? 0) + request.omittedFileCount,
            readFailureCount: request.readFailureCount,
          }
        : response;
    if (designIdRef.current !== requestDesignId) return result;
    void refetch();
    if (result.resolvedCssVars && onTokensApplied) {
      onTokensApplied(result.resolvedCssVars);
    }
    return result;
  };

  const applyStarterTheme = () => {
    const requestDesignId = designId;
    starterMutation.mutate(
      { designId },
      {
        onSuccess: (response) => {
          if (designIdRef.current !== requestDesignId) return;
          void refetch();
          if (response.resolvedCssVars && onTokensApplied) {
            onTokensApplied(response.resolvedCssVars);
          }
          toast.add({
            type: "success",
            title: t("designEditor.tokens.starterApplied", {
              count: response.importedCount,
            }),
          });
        },
        onError: (error) => {
          toast.add({
            type: "error",
            title: t("designEditor.tokens.starterFailed", {
              message: error.message,
            }),
          });
        },
      },
    );
  };

  const tokenCount = data?.tokenCount ?? 0;
  const showSearch = searchOpen || Boolean(search.trim());
  const query = search.trim().toLowerCase();
  const allGroups = useMemo(
    () =>
      pendingOrder && orderedTokens
        ? groupDesignTokens(orderedTokens)
        : (data?.groups ?? []),
    [data, pendingOrder, orderedTokens],
  );
  const groups = useMemo(() => {
    if (!query) return allGroups;
    return allGroups
      .map((section) => ({
        ...section,
        tokens: section.tokens.filter((token) =>
          [token.name, token.cssVar, token.value].some((field) =>
            field.toLowerCase().includes(query),
          ),
        ),
      }))
      .filter((section) => section.tokens.length > 0);
  }, [allGroups, query]);
  const hasTokens = allGroups.length > 0;
  const focusSearch = () => {
    setSearchOpen(true);
    window.requestAnimationFrame(() => searchInputRef.current?.focus());
  };

  const nameProblemKey = (reason: "empty" | "invalid" | "taken") =>
    `designEditor.tokens.nameError.${reason}` as const;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <LeftPanelHeader
        tone="muted"
        density="compact"
        title={
          tokenCount > 0
            ? t("designEditor.tokens.count", { count: tokenCount })
            : t("designEditor.tokens.countNone")
        }
      >
        {tokenCount > 0 ? (
          <>
            <Tooltip>
              <TooltipTrigger
                render={
                  <IconButton
                    type="button"
                    variant="ghost"
                    color="gray"
                    size="md"
                    aria-label={t("designEditor.tokens.search")}
                    onClick={focusSearch}
                  />
                }
              >
                <MagnifyingGlassIcon />
              </TooltipTrigger>
              <TooltipPopup>{t("designEditor.tokens.search")}</TooltipPopup>
            </Tooltip>
            <SortTokensMenu sort={sort} onSortChange={setSort} />
          </>
        ) : null}
        <ImportTokensMenu
          onImport={importTokens}
          isPending={importMutation.isPending}
        />
        <AddTokenMenu onPick={addToken} disabled={!data} />
      </LeftPanelHeader>

      <div className="flex min-h-0 flex-1 flex-col">
        {showSearch && (
          <LeftPanelSearchField
            ref={searchInputRef}
            value={search}
            placeholder={t("designEditor.tokens.search")}
            onValueChange={setSearch}
            onEscapeWhenEmpty={() => setSearchOpen(false)}
          />
        )}

        {isLoading && (
          <div>
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex h-8 items-center gap-2 px-4">
                <div className="size-4 shrink-0">
                  <Skeleton />
                </div>
                <div className="h-3" style={{ width: `${40 + (i % 3) * 15}%` }}>
                  <Skeleton />
                </div>
              </div>
            ))}
          </div>
        )}

        {!isLoading && !hasTokens && (
          <Empty>
            <EmptyIcon>
              <GridIcon />
            </EmptyIcon>
            <EmptyTitle>{t("designEditor.tokens.empty")}</EmptyTitle>
            <EmptyDescription>
              {t("designEditor.tokens.emptyHint")}
            </EmptyDescription>
            <EmptyActions>
              <Button
                size="md"
                disabled={!data || starterMutation.isPending}
                onClick={applyStarterTheme}
              >
                {t("designEditor.tokens.useStarter")}
              </Button>
              <Button
                size="md"
                variant="outline"
                color="gray"
                disabled={!data}
                onClick={() => addToken("color")}
              >
                {t("designEditor.tokens.create")}
              </Button>
            </EmptyActions>
          </Empty>
        )}

        {!isLoading && hasTokens && groups.length === 0 && (
          <p className="type-body-small px-3 py-8 text-center text-fg-muted">
            {t("designEditor.tokens.noMatches")}
          </p>
        )}

        {!isLoading && groups.length > 0 && (
          <TokensTree
            key={designId}
            groups={groups}
            onReorder={reorderTokens}
            sort={sort}
            groupMeta={groupLabel}
            typeIcon={(type) => groupLabel(tokenGroupForType(type)).Icon}
            isColor={(token) =>
              token.type === "color" && isColorValue(token.value)
            }
            takenNames={
              new Set(
                (data?.tokens ?? []).map((token) =>
                  tokenDisplayName(token.cssVar),
                ),
              )
            }
            renamingId={renamingId}
            onRenamingChange={setRenamingId}
            onRename={(cssVar, nextName) => void renameToken(cssVar, nextName)}
            onNameInvalid={(reason) =>
              toast.add({ type: "error", title: t(nameProblemKey(reason)) })
            }
            onValueCommit={commitValue}
            onColorCommit={commitTokenColor}
            onDuplicate={duplicateTokens}
            onDelete={(token) => void deleteToken(token.cssVar, false)}
          />
        )}
      </div>

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("designEditor.tokens.deleteTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget?.message}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("home.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTarget) void deleteToken(deleteTarget.cssVar, true);
                setDeleteTarget(null);
              }}
            >
              {t("designEditor.tokens.menu.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>

      {applyMutation.isPending && (
        <div className="flex items-center gap-1.5 border-t border-line-subtle px-3 py-1.5">
          <Spinner />
          <span className="type-caption text-fg-muted">
            {t("designEditor.tokens.applying")}
          </span>
        </div>
      )}
    </div>
  );
}
