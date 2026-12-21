import {
  DirectionProvider,
  useDirection,
} from "@base-ui/react/direction-provider";
import { IconPaperclip, IconPlus } from "@tabler/icons-react";
import {
  useCallback,
  useId,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type ReactElement,
} from "react";

import { IconButton } from "../ui/base-ui/button.js";
import {
  Menu,
  MenuPopup,
  MenuCheckboxItem,
  MenuGroup,
  MenuItem,
  MenuLinkItem,
  MenuGroupLabel,
  MenuSeparator,
  MenuSubmenuRoot,
  MenuSubmenuPopup,
  MenuSubmenuTrigger,
  MenuTrigger,
} from "../ui/base-ui/menu.js";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "../ui/base-ui/tooltip.js";
import { formatAttachmentError } from "./attachment-accept.js";
import {
  ComposerContextPicker,
  type ComposerContextPickerConfig,
} from "./ComposerContextPicker.js";
import { ComposerContextPickerDialog } from "./ComposerContextPickerDialog.js";
import { useComposerRuntimeAdapters } from "./runtime-adapters.js";
import { useComposerPanelPlacement } from "./use-composer-panel-placement.js";

export {
  ComposerContextSearchInput,
  type ComposerContextSearchInputProps,
} from "./ComposerContextSearchInput.js";
export type {
  ComposerContextPickerConfig,
  ComposerContextPickerItem,
  ComposerContextPickerRequest,
  ComposerContextPickerResult,
  ComposerContextPickerSelection,
  ComposerContextPickerFooterAction,
} from "./ComposerContextPicker.js";

interface ComposerContextMenuEntry {
  id: string;
  label: string;
  description?: string;
  intent?: "add-context" | "invoke-integration";
  order?: number;
  section?: "context" | "integrations" | "commands";
  referenceType?: string;
  referencePicker?: { referenceType: string; source: string };
  keywords?: readonly string[];
  icon?: ReactNode;
  disabled?: boolean;
  opensDialog?: boolean;
}
export type ComposerContextMenuAction = ComposerContextMenuEntry & {
  checked?: boolean;
  onDismiss?: () => void;
  children?: never;
} & (
    | {
        picker: ComposerContextPickerConfig;
        referencePicker?: never;
        render?: never;
        onSelect?: never;
        renderLink?: never;
      }
    | {
        referencePicker: { referenceType: string; source: string };
        picker?: never;
        render?: never;
        onSelect?: never;
        renderLink?: never;
      }
    | {
        renderLink: (children: ReactNode) => ReactElement;
        referencePicker?: never;
        picker?: never;
        render?: never;
        onSelect?: never;
      }
    | {
        onSelect: () => void | Promise<void>;
        referencePicker?: never;
        render?: (controls: ComposerContextPageControls) => ReactNode;
        picker?: never;
        renderLink?: never;
      }
  );
export interface ComposerContextPageControls {
  onBack(): void;
  onClose(options?: { restoreFocus?: boolean }): void;
  onResume(): void;
}
export interface ComposerContextMenuCategory extends ComposerContextMenuEntry {
  referencePicker?: never;
  children: readonly ComposerContextMenuItem[];
  searchPlaceholder?: string;
  onSelect?: never;
  picker?: never;
  render?: never;
}
export type ComposerContextMenuItem =
  | ComposerContextMenuAction
  | ComposerContextMenuCategory;
export interface ComposerContextMenuProps {
  items: readonly ComposerContextMenuItem[];
  integrationStatus?: {
    scopeKey?: string;
    loading?: boolean;
    error?: string;
    onRetry?: () => void | Promise<unknown>;
  };
  menuActionItems?: readonly ComposerContextMenuItem[];
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  addAttachment?: (file: File) => Promise<unknown>;
  onAttachmentRequest?: () => void;
  attachmentAccept?: string;
  onAttachmentError?: (message: string) => void;
  /**
   * Skips the context menu and shows only the attachment control, as the
   * meeting-notes composer's single paperclip does. The hidden file input and
   * the `addAttachment` plumbing are the same as in the menu.
   */
  attachOnly?: boolean;
  /** Accessible name of the attach-only control. */
  attachLabel?: string;
  /** Accessible name while an upload is in flight, when the host knows it. */
  attachBusyLabel?: string;
  attachBusy?: boolean;
  onDisabledFocus?: () => void;
  onRestoreFocus?: () => void;
  contextButtonTooltipDisabled?: boolean;
  disabled?: boolean;
  /** Runs this action or opens its picker as a dialog; each new object is a new request. */
  openEntry?: { id: string } | null;
}
interface ComposerContextPage {
  id: string;
  origin: string[];
  onDismiss?: () => void;
}
interface ComposerContextDialogSession {
  id: string;
  scopeKey?: string;
}

// Without a dialog presentation a picker selects one item through onSelect,
// which the dialog's single-select mode does too.
function asDialogPicker(
  picker: ComposerContextPickerConfig,
): ComposerContextPickerConfig {
  return typeof picker.presentation === "object"
    ? picker
    : ({
        ...picker,
        presentation: { type: "dialog", mode: "single" },
      } as ComposerContextPickerConfig);
}

function findAction(
  items: readonly ComposerContextMenuItem[],
  id: string,
  inheritedDisabled = false,
): ComposerContextMenuAction | undefined {
  for (const item of items) {
    const disabled = inheritedDisabled || item.disabled === true;
    if (item.children) {
      const match = findAction(item.children, id, disabled);
      if (match) return match;
    } else if (item.id === id)
      return disabled ? { ...item, disabled: true } : item;
  }
}

export interface ComposerContextActionMatch {
  action: ComposerContextMenuAction;
  /** Category ids from the searched items down to the action. */
  path: string[];
  /** Labels of those categories, outermost first. */
  categories: string[];
}

/** Every action under `items` that matches `query`; an empty query matches all. */
export function searchComposerContextActions(
  items: readonly ComposerContextMenuItem[],
  query: string,
): ComposerContextActionMatch[] {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matches: ComposerContextActionMatch[] = [];
  const visit = (
    entries: readonly ComposerContextMenuItem[],
    path: string[],
    categories: string[],
    searchable: string[],
    disabled: boolean,
  ) => {
    for (const entry of entries) {
      const text = [
        ...searchable,
        entry.label,
        entry.description ?? "",
        ...(entry.keywords ?? []),
      ];
      const entryDisabled = disabled || entry.disabled === true;
      if (entry.children)
        visit(
          entry.children,
          [...path, entry.id],
          [...categories, entry.label],
          text,
          entryDisabled,
        );
      else if (
        terms.every((term) => text.join(" ").toLocaleLowerCase().includes(term))
      )
        matches.push({
          action: entryDisabled ? { ...entry, disabled: true } : entry,
          path,
          categories,
        });
    }
  };
  visit(items, [], [], [], false);
  return matches;
}

export function getComposerContextMenuEntries(
  items: readonly ComposerContextMenuItem[],
  path: readonly string[],
  query: string,
): ComposerContextMenuItem[] {
  let scope = items;
  for (const id of path) {
    const category = scope.find((item) => item.id === id);
    if (!category?.children || category.disabled) return [];
    scope = category.children;
  }
  if (!query.trim()) return [...scope];
  return searchComposerContextActions(scope, query).map(({ action }) => action);
}

function ContextSubmenu({
  label,
  icon,
  disabled,
  open,
  onOpenChange,
  children,
  focusInput = false,
}: {
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  open: boolean;
  onOpenChange: (open: boolean, reason?: "escape") => void;
  children: ReactNode;
  focusInput?: boolean;
}) {
  const direction = useDirection();
  const popup = useRef<HTMLDivElement>(null);
  return (
    <MenuSubmenuRoot
      open={open}
      onOpenChangeComplete={(next) => {
        if (!next || !focusInput) return;
        requestAnimationFrame(() => {
          if (!popup.current?.hasAttribute("data-open")) return;
          popup.current
            .querySelector<HTMLElement>(
              "[data-autofocus], input:not([type=hidden]):not(:disabled), textarea:not(:disabled)",
            )
            ?.focus();
        });
      }}
      onOpenChange={(next, details) => {
        const reason = details.reason;
        if (!next && reason === "focus-out") {
          const target = (details.event as FocusEvent).relatedTarget;
          if (
            target instanceof HTMLElement &&
            target.closest('[data-agent-native-composer-popover="true"]') &&
            target.matches(
              '[role="menu"], [aria-haspopup="menu"][aria-expanded="true"]',
            )
          ) {
            details.cancel();
            return;
          }
        }
        onOpenChange(next, reason === "escape-key" ? "escape" : undefined);
      }}
    >
      <MenuSubmenuTrigger disabled={disabled} leading={icon} label={label}>
        <span className="min-w-0 truncate">{label}</span>
      </MenuSubmenuTrigger>
      <MenuSubmenuPopup
        ref={popup}
        dir={direction}
        className="w-64"
        collisionPadding={12}
        data-agent-native-composer-popover="true"
      >
        {children}
      </MenuSubmenuPopup>
    </MenuSubmenuRoot>
  );
}

function ContextEntryLabel({ label, description }: ComposerContextMenuEntry) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5 @md:flex-row @md:items-baseline @md:gap-2">
      <span
        className={
          description
            ? "min-w-0 truncate @md:max-w-[60%] @md:shrink-0"
            : "min-w-0 truncate"
        }
      >
        {label}
      </span>
      {description && (
        <span className="min-w-0 flex-1 truncate text-fg-muted">
          {description}
        </span>
      )}
    </span>
  );
}

export function ComposerContextMenu({
  items,
  menuActionItems = [],
  integrationStatus,
  loading,
  error: searchError,
  onRetry,
  open: controlledOpen,
  onOpenChange,
  addAttachment,
  onAttachmentRequest,
  attachmentAccept,
  onAttachmentError,
  attachOnly = false,
  attachLabel,
  attachBusyLabel,
  attachBusy = false,
  onDisabledFocus,
  onRestoreFocus,
  contextButtonTooltipDisabled = false,
  disabled,
  openEntry,
}: ComposerContextMenuProps) {
  const t = useComposerRuntimeAdapters().translate!;
  const sectionId = useId();
  const sortEntries = (entries: readonly ComposerContextMenuItem[]) =>
    [...entries].sort(
      (left, right) =>
        (left.order ?? 100) - (right.order ?? 100) ||
        left.label.localeCompare(right.label) ||
        left.id.localeCompare(right.id),
    );
  const seen = new Set<string>();
  const sections: Record<
    "context" | "integrations" | "commands",
    ComposerContextMenuItem[]
  > = { context: [], integrations: [], commands: [] };
  const collect = (
    entries: readonly ComposerContextMenuItem[],
    inherited?: "context" | "integrations" | "commands",
    inheritedDisabled = false,
  ) => {
    const retained: ComposerContextMenuItem[] = [];
    for (const item of entries) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      const section =
        item.section ??
        (item.intent === "invoke-integration"
          ? "integrations"
          : (inherited ?? "context"));
      const entry = inheritedDisabled ? { ...item, disabled: true } : item;
      if (item.children && !item.section && !item.intent) {
        const children = collect(
          item.children,
          section,
          inheritedDisabled || item.disabled === true,
        );
        if (children.length)
          retained.push({
            ...item,
            ...(inheritedDisabled ? { disabled: true } : {}),
            children,
          });
      } else if (section !== (inherited ?? "context"))
        sections[section].push(entry);
      else retained.push(entry);
    }
    return retained;
  };
  sections.context.push(...collect(items));
  sections.commands.push(...collect(menuActionItems, "commands"));
  const hasIntegrations = Boolean(
    sections.integrations.length ||
    integrationStatus?.loading ||
    integrationStatus?.error,
  );
  const hasAttachments = Boolean(
    sections.context.length ||
    addAttachment ||
    onAttachmentRequest ||
    loading ||
    searchError,
  );
  const allItems = [...menuActionItems, ...items];
  const onDisabledFocusRef = useRef(onDisabledFocus);
  onDisabledFocusRef.current = onDisabledFocus;
  const disabledFocusFrame = useRef<number | null>(null);
  const resumedPageClose = useRef<string | null>(null);
  const resumedPageCloseFrame = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (disabledFocusFrame.current !== null)
        window.cancelAnimationFrame(disabledFocusFrame.current);
      if (resumedPageCloseFrame.current !== null)
        window.cancelAnimationFrame(resumedPageCloseFrame.current);
    },
    [],
  );
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const [triggerTooltipOpen, setTriggerTooltipOpen] = useState(false);
  const [path, setPath] = useState<string[]>([]);
  const pathRef = useRef(path);
  const [page, setPage] = useState<ComposerContextPage | null>(null);
  const pageRef = useRef(page);
  const itemsRef = useRef(allItems);
  itemsRef.current = allItems;
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const placement = useComposerPanelPlacement(triggerRef, open);
  const pendingDialog = useRef<ComposerContextDialogSession | null>(null);
  const pendingAttachmentRequest = useRef(false);
  const [dialog, setDialog] = useState<ComposerContextDialogSession | null>(
    null,
  );
  const dialogRef = useRef(dialog);
  dialogRef.current = dialog;
  const dialogAction = dialog ? findAction(allItems, dialog.id) : undefined;
  const dialogAvailable =
    !dialogAction?.disabled &&
    dialogAction?.picker &&
    dialogAction.picker.scopeKey === dialog?.scopeKey;
  useEffect(() => {
    if (dialog && !dialogAvailable && !disabled) {
      dialogRef.current = null;
      setDialog(null);
    }
  }, [dialog, dialogAvailable, disabled]);
  useEffect(() => {
    if (contextButtonTooltipDisabled) setTriggerTooltipOpen(false);
  }, [contextButtonTooltipDisabled]);
  const restoreFocusOnClose = useRef(true);
  const label = t("agentChat.composer.addContext", {
    defaultValue: "Add context",
  });
  const uploadLabel = t("agentChat.composer.menu.uploadFile", {
    defaultValue: "Files and images",
  });
  const attachName =
    attachLabel ??
    t("agentChat.composer.attachFiles", { defaultValue: "Attach files" });
  const attachBusyName =
    attachBusyLabel ??
    t("agentChat.composer.uploadingAttachments", {
      defaultValue: "Uploading attachments",
    });
  const attachDisabled = disabled;
  const canAttach = Boolean(addAttachment || onAttachmentRequest);
  const reportError = useCallback(
    (cause: unknown, fileName?: string) => {
      const fallback = t("agentChat.composer.contextActionFailed", {
        defaultValue: "Could not add context.",
      });
      const message = formatAttachmentError(
        cause,
        fileName ? `${fileName}: ${fallback}` : fallback,
        fileName
          ? `${fileName}: ${t("agentChat.composer.unsupportedFileType", {
              defaultValue: "This file type isn't supported.",
            })}`
          : fallback,
      );
      setError(message);
      onAttachmentError?.(message);
    },
    [t, onAttachmentError],
  );
  const dismissPage = useCallback(() => {
    const current = pageRef.current;
    pageRef.current = null;
    setPage(null);
    if (!current) return;
    try {
      (
        findAction(itemsRef.current, current.id)?.onDismiss ?? current.onDismiss
      )?.();
    } catch (cause) {
      reportError(cause);
    }
  }, [reportError]);
  const updatePath = useCallback((next: string[]) => {
    pathRef.current = next;
    setPath(next);
  }, []);
  const changeOpen = useCallback(
    (next: boolean) => {
      if (controlledOpen === undefined) setInternalOpen(next);
      onOpenChange?.(next);
      if (!next) {
        dismissPage();
        updatePath([]);
      }
    },
    [controlledOpen, dismissPage, onOpenChange, updatePath],
  );
  useEffect(() => {
    if (!disabled) return;
    pendingDialog.current = null;
    if (open) {
      restoreFocusOnClose.current = false;
      changeOpen(false);
    }
    const closingDialog = dialogRef.current;
    if (!closingDialog) return;
    dialogRef.current = null;
    setDialog(null);
    try {
      findAction(itemsRef.current, closingDialog.id)?.onDismiss?.();
    } catch (cause) {
      reportError(cause);
    }
    disabledFocusFrame.current = window.requestAnimationFrame(() => {
      disabledFocusFrame.current = null;
      onDisabledFocusRef.current?.();
    });
  }, [disabled, open, changeOpen, reportError]);
  const selectAction = (action: ComposerContextMenuAction) => {
    setError(null);
    try {
      void Promise.resolve(action.onSelect?.()).catch(reportError);
    } catch (cause) {
      reportError(cause);
    }
  };
  const activate = (
    action: ComposerContextMenuAction,
    origin: string[],
    select = true,
  ) => {
    dismissPage();
    const next = { id: action.id, origin, onDismiss: action.onDismiss };
    pageRef.current = next;
    setPage(next);
    updatePath([...origin, action.id]);
    if (select && !action.picker) selectAction(action);
  };
  const openRequestedEntry = (id: string) => {
    if (disabled) return;
    const action = findAction(allItems, id);
    if (!action || action.disabled || action.render) {
      reportError(
        new Error(
          t("agentChat.composer.contextActionFailed", {
            defaultValue: "Could not add context.",
          }),
        ),
      );
      return;
    }
    setError(null);
    if (!action.picker) {
      selectAction(action);
      return;
    }
    // A request starts outside the menu, so its picker opens as a dialog: a
    // submenu opened programmatically loses focus to its parents and closes.
    const session = { id: action.id, scopeKey: action.picker.scopeKey };
    dialogRef.current = session;
    setDialog(session);
  };
  const openRequestedEntryRef = useRef(openRequestedEntry);
  openRequestedEntryRef.current = openRequestedEntry;
  useEffect(() => {
    if (openEntry) openRequestedEntryRef.current(openEntry.id);
  }, [openEntry]);
  const currentAction = page ? findAction(allItems, page.id) : undefined;
  useEffect(() => {
    if (
      page &&
      (currentAction?.disabled ||
        (!currentAction?.render && !currentAction?.picker))
    ) {
      dismissPage();
      updatePath(page.origin);
    }
  }, [page, currentAction, dismissPage, updatePath]);

  const renderEntries = (
    entries: readonly ComposerContextMenuItem[],
    origin: string[],
  ): ReactNode => (
    <>
      {sortEntries(entries).map((entry) => {
        const branch = [...origin, entry.id];
        const expanded = branch.every((id, index) => path[index] === id);
        if (entry.children) {
          return (
            <ContextSubmenu
              key={entry.id}
              label={entry.label}
              icon={entry.icon}
              disabled={entry.disabled}
              open={expanded}
              onOpenChange={(next, reason) => {
                if (
                  !next &&
                  reason !== "escape" &&
                  resumedPageClose.current &&
                  pathRef.current.includes(resumedPageClose.current)
                )
                  return;
                const isOpen = branch.every(
                  (id, index) => pathRef.current[index] === id,
                );
                if (next === isOpen) return;
                if (!next) {
                  dismissPage();
                  updatePath(origin);
                  return;
                }
                setError(null);
                updatePath(branch);
              }}
            >
              {renderEntries(entry.children, branch)}
            </ContextSubmenu>
          );
        }
        if (entry.picker && typeof entry.picker.presentation === "object") {
          return (
            <MenuItem
              key={entry.id}
              disabled={entry.disabled}
              label={entry.label}
              leading={entry.icon}
              closeOnClick={false}
              onClick={() => {
                pendingDialog.current = {
                  id: entry.id,
                  scopeKey: entry.picker?.scopeKey,
                };
                changeOpen(false);
              }}
            >
              <ContextEntryLabel {...entry} />
            </MenuItem>
          );
        }
        if (entry.picker || entry.render) {
          const back = () => {
            dismissPage();
            updatePath(origin);
          };
          const activePage = page;
          return (
            <ContextSubmenu
              key={entry.id}
              label={entry.label}
              icon={entry.icon}
              disabled={entry.disabled}
              open={expanded}
              focusInput
              onOpenChange={(next, reason) => {
                if (
                  !next &&
                  reason !== "escape" &&
                  resumedPageClose.current === entry.id
                ) {
                  resumedPageClose.current = null;
                  if (resumedPageCloseFrame.current !== null) {
                    window.cancelAnimationFrame(resumedPageCloseFrame.current);
                    resumedPageCloseFrame.current = null;
                  }
                  return;
                }
                const isOpen = branch.every(
                  (id, index) => pathRef.current[index] === id,
                );
                if (next === isOpen) return;
                if (!next) {
                  back();
                  return;
                }
                setError(null);
                activate(entry, origin);
              }}
            >
              {entry.picker ? (
                <ComposerContextPicker
                  key={JSON.stringify([entry.id, entry.picker.scopeKey])}
                  config={entry.picker}
                  onClose={() => {
                    if (pageRef.current === activePage) changeOpen(false);
                  }}
                />
              ) : entry.render && expanded ? (
                entry.render({
                  onBack: back,
                  onClose: (options) => {
                    if (pageRef.current !== activePage) return;
                    restoreFocusOnClose.current =
                      options?.restoreFocus !== false;
                    changeOpen(false);
                  },
                  onResume: () => {
                    const action = findAction(itemsRef.current, entry.id);
                    if (!action?.render || action.disabled) {
                      reportError(
                        new Error(
                          t("agentChat.composer.contextActionFailed", {
                            defaultValue: "Could not add context.",
                          }),
                        ),
                      );
                      return;
                    }
                    resumedPageClose.current = entry.id;
                    if (resumedPageCloseFrame.current !== null)
                      window.cancelAnimationFrame(
                        resumedPageCloseFrame.current,
                      );
                    resumedPageCloseFrame.current =
                      window.requestAnimationFrame(() => {
                        resumedPageCloseFrame.current = null;
                        if (resumedPageClose.current === entry.id)
                          resumedPageClose.current = null;
                      });
                    triggerRef.current?.focus();
                    changeOpen(true);
                    activate(action, origin, false);
                  },
                })
              ) : null}
            </ContextSubmenu>
          );
        }
        if (entry.renderLink) {
          return entry.disabled ? (
            <MenuItem key={entry.id} disabled leading={entry.icon}>
              <ContextEntryLabel {...entry} />
            </MenuItem>
          ) : (
            <MenuLinkItem
              key={entry.id}
              onClick={(event) => {
                if (
                  event.button === 0 &&
                  !event.metaKey &&
                  !event.ctrlKey &&
                  !event.shiftKey &&
                  !event.altKey
                )
                  changeOpen(false);
              }}
              label={entry.label}
              render={entry.renderLink(
                <>
                  {entry.icon && (
                    <span className="menu-item-leading">{entry.icon}</span>
                  )}
                  <ContextEntryLabel {...entry} />
                </>,
              )}
            />
          );
        }
        if (entry.checked !== undefined) {
          return (
            <MenuCheckboxItem
              key={entry.id}
              checked={entry.checked}
              disabled={entry.disabled}
              closeOnClick={false}
              onClick={() => {
                selectAction(entry);
              }}
            >
              {entry.icon && (
                <span className="shrink-0 [&>svg]:size-4">{entry.icon}</span>
              )}
              <ContextEntryLabel {...entry} />
            </MenuCheckboxItem>
          );
        }
        return (
          <MenuItem
            key={entry.id}
            disabled={entry.disabled}
            label={entry.label}
            leading={entry.icon}
            closeOnClick={false}
            onClick={() => {
              if (entry.opensDialog) restoreFocusOnClose.current = false;
              changeOpen(false);
              selectAction(entry);
            }}
          >
            <ContextEntryLabel {...entry} />
          </MenuItem>
        );
      })}
    </>
  );

  const attachmentInput = addAttachment ? (
    <input
      ref={inputRef}
      type="file"
      multiple
      accept={attachmentAccept}
      hidden
      onChange={(event) => {
        const files = Array.from(event.target.files ?? []);
        event.target.value = "";
        setError(null);
        let reported = false;
        for (const file of files) {
          void Promise.resolve()
            .then(() => addAttachment(file))
            .catch((cause) => {
              if (reported) return;
              reported = true;
              reportError(cause, file.name);
            });
        }
      }}
    />
  ) : null;

  const errorNotice = error && (
    <span
      role="alert"
      className="min-w-0 [overflow-wrap:anywhere] text-xs text-status-warning-fg"
    >
      {error}
    </span>
  );

  // Attach-only: the same input and the same `addAttachment` plumbing, with a
  // single paperclip control instead of a menu. The meeting-notes composer has
  // one attachment control and no "+" menu, so it asks for this shape.
  if (attachOnly && canAttach) {
    return (
      <>
        {attachmentInput}
        <Tooltip
          open={triggerTooltipOpen && !contextButtonTooltipDisabled}
          onOpenChange={setTriggerTooltipOpen}
        >
          <TooltipTrigger
            render={
              <IconButton
                ref={triggerRef}
                type="button"
                variant="ghost"
                aria-label={attachBusy ? attachBusyName : attachName}
                aria-busy={attachBusy}
                size="sm"
                color="gray"
                className="shrink-0"
                data-agent-composer-slot="attach-button"
                disabled={attachDisabled}
                onClick={(event) => {
                  event.stopPropagation();
                  if (addAttachment) inputRef.current?.click();
                  else onAttachmentRequest?.();
                }}
              >
                <IconPaperclip size={16} />
              </IconButton>
            }
          />
          <TooltipPopup>
            {attachBusy ? attachBusyName : attachName}
          </TooltipPopup>
        </Tooltip>
        {errorNotice}
      </>
    );
  }

  return (
    <>
      {attachmentInput}
      <DirectionProvider direction={placement.direction}>
        <Menu
          open={open}
          onOpenChange={changeOpen}
          onOpenChangeComplete={(next) => {
            if (next) return;
            if (pendingDialog.current) {
              dialogRef.current = pendingDialog.current;
              setDialog(pendingDialog.current);
              pendingDialog.current = null;
            } else if (pendingAttachmentRequest.current) {
              pendingAttachmentRequest.current = false;
              triggerRef.current?.focus();
              onAttachmentRequest?.();
            } else if (restoreFocusOnClose.current) {
              onRestoreFocus?.();
            }
            restoreFocusOnClose.current = true;
          }}
        >
          <Tooltip
            open={triggerTooltipOpen && !contextButtonTooltipDisabled}
            onOpenChange={setTriggerTooltipOpen}
          >
            <TooltipTrigger
              render={
                <MenuTrigger
                  render={
                    <IconButton
                      ref={triggerRef}
                      type="button"
                      variant="ghost"
                      size="md"
                      color="gray"
                      className="shrink-0"
                      data-agent-composer-slot="plus-button"
                      disabled={disabled}
                      aria-label={label}
                      onClick={(event) => event.stopPropagation()}
                    >
                      <IconPlus />
                    </IconButton>
                  }
                />
              }
            />
            <TooltipPopup>{label}</TooltipPopup>
          </Tooltip>
          <MenuPopup
            dir={placement.direction}
            align="start"
            side={placement.side}
            sideOffset={placement.sideOffset}
            alignOffset={placement.alignOffset}
            collisionPadding={12}
            style={{ maxHeight: placement.maxHeight }}
            className="@container w-64"
            data-agent-native-composer-popover="true"
            finalFocus={() => {
              if (
                pendingDialog.current ||
                pendingAttachmentRequest.current ||
                !restoreFocusOnClose.current ||
                onRestoreFocus
              )
                return false;
              return true;
            }}
          >
            <div className="contents">
              {hasAttachments && (
                <MenuGroup
                  aria-labelledby={`${sectionId}-context`}
                  aria-busy={loading || undefined}
                >
                  <MenuGroupLabel
                    id={`${sectionId}-context`}
                    className="sr-only"
                  >
                    {t("agentChat.composer.menu.attachToMessage", {
                      defaultValue: "Add context",
                    })}
                  </MenuGroupLabel>
                  {(addAttachment || onAttachmentRequest) && (
                    <MenuItem
                      closeOnClick={false}
                      leading={<IconPaperclip aria-hidden="true" />}
                      onClick={() => {
                        if (onAttachmentRequest) {
                          pendingAttachmentRequest.current = true;
                          changeOpen(false);
                        } else {
                          changeOpen(false);
                          inputRef.current?.click();
                        }
                      }}
                    >
                      {uploadLabel}
                    </MenuItem>
                  )}
                  {renderEntries(sections.context, [])}
                  <div
                    role="presentation"
                    aria-hidden="true"
                    className={
                      loading ? "px-2 py-1 text-xs text-fg-muted" : "sr-only"
                    }
                  >
                    {loading
                      ? t("agentChat.composer.contextPending", {
                          defaultValue: "Loading context…",
                        })
                      : ""}
                  </div>
                  {searchError && (
                    <div
                      role="presentation"
                      aria-hidden="true"
                      className="px-2 py-1 text-sm text-status-warning-fg"
                    >
                      {searchError}
                    </div>
                  )}
                  {searchError && onRetry && (
                    <MenuItem
                      closeOnClick={false}
                      onClick={() => {
                        try {
                          void Promise.resolve(onRetry()).catch(reportError);
                        } catch (cause) {
                          reportError(cause);
                        }
                      }}
                    >
                      {t("agentChat.common.retry", { defaultValue: "Retry" })}
                    </MenuItem>
                  )}
                </MenuGroup>
              )}
              {hasIntegrations && (
                <>
                  {hasAttachments && <MenuSeparator />}
                  <MenuGroup
                    aria-labelledby={`${sectionId}-integrations`}
                    aria-busy={integrationStatus?.loading || undefined}
                  >
                    <MenuGroupLabel
                      id={`${sectionId}-integrations`}
                      className="sr-only"
                    >
                      {t("agentChat.composer.menu.integrations", {
                        defaultValue: "Integrations",
                      })}
                    </MenuGroupLabel>
                    {renderEntries(sections.integrations, [])}
                    {integrationStatus?.loading && (
                      <div
                        role="presentation"
                        aria-hidden="true"
                        className="px-2 py-1 text-xs text-fg-muted"
                      >
                        {t("agentChat.common.loading", {
                          defaultValue: "Loading...",
                        })}
                      </div>
                    )}
                    {integrationStatus?.error && (
                      <div
                        role="presentation"
                        aria-hidden="true"
                        className="px-2 py-1 text-sm text-status-warning-fg"
                      >
                        {integrationStatus.error}
                      </div>
                    )}
                    {integrationStatus?.error && integrationStatus.onRetry && (
                      <MenuItem
                        closeOnClick={false}
                        onClick={() => {
                          try {
                            void Promise.resolve(
                              integrationStatus.onRetry?.(),
                            ).catch(reportError);
                          } catch (cause) {
                            reportError(cause);
                          }
                        }}
                      >
                        {t("agentChat.common.retry", { defaultValue: "Retry" })}
                      </MenuItem>
                    )}
                  </MenuGroup>
                </>
              )}
              {sections.commands.length > 0 && (
                <>
                  {(hasAttachments || hasIntegrations) && <MenuSeparator />}
                  <MenuGroup aria-labelledby={`${sectionId}-commands`}>
                    <MenuGroupLabel
                      id={`${sectionId}-commands`}
                      className="sr-only"
                    >
                      {t("agentChat.composer.menu.commands", {
                        defaultValue: "Commands",
                      })}
                    </MenuGroupLabel>
                    {renderEntries(sections.commands, [])}
                  </MenuGroup>
                </>
              )}
            </div>
          </MenuPopup>
        </Menu>
      </DirectionProvider>
      <div role="status" aria-live="polite" className="sr-only">
        {open && (loading || integrationStatus?.loading)
          ? t("agentChat.common.loading", { defaultValue: "Loading..." })
          : ""}
      </div>
      {open && (searchError || integrationStatus?.error) && (
        <div role="alert" className="sr-only">
          {searchError ?? integrationStatus?.error}
        </div>
      )}
      {dialog && dialogAvailable && dialogAction?.picker && (
        <ComposerContextPickerDialog
          key={JSON.stringify([dialog.id, dialogAction.picker.scopeKey])}
          title={dialogAction.label}
          config={asDialogPicker(dialogAction.picker)}
          onClose={() => {
            if (dialogRef.current !== dialog) return;
            dialogRef.current = null;
            setDialog(null);
            try {
              dialogAction.onDismiss?.();
            } catch (cause) {
              reportError(cause);
            }
          }}
          onRestoreFocus={() => {
            if (dialogRef.current) return;
            if (!disabled) {
              if (onRestoreFocus) onRestoreFocus();
              else triggerRef.current?.focus();
            }
          }}
        />
      )}
      {errorNotice}
    </>
  );
}
