import {
  IconStack2,
  IconTrash,
  IconPlus,
  IconHelp,
  IconHistory,
  IconTerminal2,
  IconClipboardList,
  IconPencil,
} from "@tabler/icons-react";
import React, {
  useState,
  useEffect,
  useRef,
  useId,
  useImperativeHandle,
  forwardRef,
} from "react";

import { Popover, PopoverAnchor, PopoverContent } from "../ui/popover.js";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip.js";
import { MentionItemMedia } from "./MentionItemMedia.js";
import { COMPOSER_POPOVER_SURFACE_CLASS } from "./popover-surface.js";
import { useComposerRuntimeAdapters } from "./runtime-adapters.js";
import type { MentionItem, SkillResult, SlashCommand } from "./types.js";

export interface MentionPopoverRef {
  moveUp: () => void;
  moveDown: () => void;
  getSelectedIndex: () => number;
  getSelectedMention: () => MentionItem | null;
  getSelectedCommand: () => SlashCommand | null;
  /** Runs Retry if it is the highlighted row; false when it is not. */
  activateRetry: () => boolean;
}

/** The composer box the popover opens against, in viewport px. */
export interface ComposerPopoverPosition {
  top: number;
  left: number;
  width?: number;
  /** The composer's bottom edge; the popover opens below it when above has no room. */
  bottom?: number;
  /** Where the trigger character starts. */
  caretLeft?: number;
}

interface MentionPopoverProps {
  type: "@" | "/";
  position: ComposerPopoverPosition | null;
  /** Starts the popover at the trigger character instead of the composer's left edge. */
  alignToCaret?: boolean;
  mentionItems: MentionItem[];
  skills: SkillResult[];
  commands?: SlashCommand[];
  hint?: string;
  isLoading: boolean;
  /** Why some @ items could not load; shown above the items that did. */
  error?: string;
  onRetry?: () => void;
  query: string;
  onSelectMention: (item: MentionItem) => void;
  onSelectSkill: (skill: SkillResult) => void;
  onSelectCommand?: (command: SlashCommand) => void;
  onClose: () => void;
  /**
   * "stacked" shows a larger avatar with the description under the label, for
   * people and agent pickers where the description is an identity (an email).
   */
  density?: "default" | "stacked";
  /**
   * Show sections in the order their items arrive. The default search streams
   * its sections as each source resolves, so they are sorted; a host's own list
   * already is in the order it wants, and an "Agents" section of its own would
   * otherwise jump to the top.
   */
  keepSectionOrder?: boolean;
  /** Sections drawn before every other section, in this order. */
  leadingSections?: readonly string[];
  /** Shows at most this many rows in each section; typing narrows the rest. */
  maxRowsPerSection?: number;
  /** Shows the move / pick / close keys under the @ list and on the highlighted row. */
  showKeyHints?: boolean;
  /** The editor keeps focus and points here with aria-controls and aria-activedescendant. */
  listboxId?: string;
  onActiveOptionChange?: (optionId: string | undefined) => void;
}

const iconProps = { size: 16, className: "shrink-0 text-muted-foreground" };
const COMPOSER_POPOVER_GAP = 8;
const COMPOSER_POPOVER_EDGE = 16;
const CARET_POPOVER_EDGE = 8;
const CARET_POPOVER_INSET = 8;
const COMPOSER_POPOVER_MAX_HEIGHT_REM = 27.5;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, Math.max(min, max)));
}

/**
 * The side the popover opens on, chosen from its max height rather than its
 * current content: above when that fits, below when only that fits, else the
 * roomier side.
 */
export function composerPopoverSide(input: {
  top: number;
  bottom: number;
  viewportHeight: number;
  maxHeight: number;
}): "top" | "bottom" {
  const reach = COMPOSER_POPOVER_GAP + COMPOSER_POPOVER_EDGE;
  const above = input.top - reach;
  const below = input.viewportHeight - input.bottom - reach;
  if (above >= input.maxHeight) return "top";
  if (below >= input.maxHeight) return "bottom";
  return above >= below ? "top" : "bottom";
}

function composerPopoverMaxHeight() {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return COMPOSER_POPOVER_MAX_HEIGHT_REM * (Number.isFinite(rem) ? rem : 16);
}

function composerAnchorRect(
  left: number,
  top: number,
  bottom: number,
  width: number,
): DOMRect {
  const height = bottom - top;
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom,
    toJSON: () => ({ left, top, width, height }),
  } as DOMRect;
}

function CommandIcon({ icon }: { icon?: string }) {
  switch (icon) {
    case "clear":
      return <IconTrash {...iconProps} />;
    case "new":
      return <IconPlus {...iconProps} />;
    case "help":
      return <IconHelp {...iconProps} />;
    case "history":
      return <IconHistory {...iconProps} />;
    case "plan":
      return <IconClipboardList {...iconProps} />;
    case "act":
      return <IconPencil {...iconProps} />;
    default:
      return <IconTerminal2 {...iconProps} />;
  }
}

function HintWithLink({ hint }: { hint: string }) {
  const t = useComposerRuntimeAdapters().translate!;
  const urlMatch = hint.match(/(https?:\/\/\S+)/);
  if (!urlMatch) return <>{hint}</>;
  const before = hint.slice(0, urlMatch.index);
  const url = urlMatch[1];
  return (
    <>
      {before}
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="underline hover:text-foreground"
      >
        {t("agentChat.mentions.learnMore", { defaultValue: "Learn more" })}
      </a>
    </>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-1 p-1">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-2 rounded px-2 py-1.5">
          <div className="h-3.5 w-3.5 rounded bg-muted animate-pulse" />
          <div
            className="h-3 rounded bg-muted animate-pulse"
            style={{ width: `${60 + i * 20}px` }}
          />
        </div>
      ))}
    </div>
  );
}

function LoadingSkeletonRow() {
  return (
    <div
      aria-hidden="true"
      className="flex items-center gap-2 rounded px-2 py-1.5"
    >
      <div className="h-3.5 w-3.5 rounded bg-muted animate-pulse" />
      <div className="h-3 w-24 rounded bg-muted animate-pulse" />
    </div>
  );
}

function FullDescriptionTooltip({
  description,
  children,
}: {
  description?: string;
  children: React.ReactElement;
}) {
  if (!description) return children;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        side="right"
        align="start"
        className="z-[10001] max-w-[280px] whitespace-normal break-words"
      >
        {description}
      </TooltipContent>
    </Tooltip>
  );
}

export const MentionPopover = forwardRef<
  MentionPopoverRef,
  MentionPopoverProps
>(function MentionPopover(props, ref) {
  const {
    type,
    position,
    alignToCaret = false,
    mentionItems,
    skills,
    commands = [],
    hint,
    isLoading,
    error,
    onRetry,
    query,
    onSelectMention,
    onSelectSkill,
    onSelectCommand,
    onClose,
    density = "default",
    keepSectionOrder = false,
    leadingSections,
    maxRowsPerSection,
    showKeyHints = false,
    listboxId: listboxIdProp,
    onActiveOptionChange,
  } = props;
  const generatedListboxId = useId();
  const listboxId = listboxIdProp ?? generatedListboxId;
  const optionId = (index: number) =>
    index === -1 ? `${listboxId}-retry` : `${listboxId}-option-${index}`;
  const stacked = density === "stacked";

  const [selectedIndex, setSelectedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const t = useComposerRuntimeAdapters().translate!;

  const sectionLabel = (section: string) => {
    switch (section) {
      case "Agents":
        return t("agentChat.mentions.sections.agents", {
          defaultValue: "Agents",
        });
      case "Connected Agents":
        return t("agentChat.mentions.sections.connectedAgents", {
          defaultValue: "Connected Agents",
        });
      case "Files":
        return t("agentChat.mentions.sections.files", {
          defaultValue: "Files",
        });
      case "Other":
        return t("agentChat.mentions.sections.other", {
          defaultValue: "Other",
        });
      default:
        if (leadingSections?.includes(section)) return section;
        // A provider label is usually an app catalog key; a plain one comes back as itself.
        return t(section, { defaultValue: section });
    }
  };

  // Focus stays in the editor, so Retry is a row above the items, at -1,
  // for the arrow keys to reach.
  const retryable = type === "@" && !!error && !!onRetry;
  const firstIndex = retryable ? -1 : 0;
  const itemIdentitySignature =
    type === "@"
      ? mentionItems.map((item) => item.id).join("\0")
      : [
          ...commands.map((command) => `command:${command.name}`),
          ...skills.map((skill) => `skill:${skill.path}`),
        ].join("\0");

  const groupedMentions = React.useMemo(() => {
    if (type !== "@") return [];
    const groups = new Map<string, MentionItem[]>();
    for (const item of mentionItems) {
      const section = item.section || "Other";
      const items = groups.get(section) ?? [];
      groups.set(section, items);
      if (maxRowsPerSection === undefined || items.length < maxRowsPerSection)
        items.push(item);
    }
    const sorted: { section: string; items: MentionItem[] }[] = [];
    for (const section of leadingSections ?? []) {
      const items = groups.get(section);
      if (!items) continue;
      sorted.push({ section, items });
      groups.delete(section);
    }
    if (keepSectionOrder)
      return [
        ...sorted,
        ...[...groups].map(([section, items]) => ({ section, items })),
      ];
    const knownSections = new Set([
      "Agents",
      "Connected Agents",
      "Files",
      "Other",
    ]);
    if (groups.has("Agents")) {
      sorted.push({ section: "Agents", items: groups.get("Agents")! });
      groups.delete("Agents");
    }
    if (groups.has("Connected Agents")) {
      sorted.push({
        section: "Connected Agents",
        items: groups.get("Connected Agents")!,
      });
      groups.delete("Connected Agents");
    }
    for (const [section, items] of groups) {
      if (!knownSections.has(section)) {
        sorted.push({ section, items });
      }
    }
    if (groups.has("Files")) {
      sorted.push({ section: "Files", items: groups.get("Files")! });
    }
    if (groups.has("Other")) {
      sorted.push({ section: "Other", items: groups.get("Other")! });
    }
    return sorted;
  }, [
    type,
    mentionItems,
    keepSectionOrder,
    leadingSections,
    maxRowsPerSection,
  ]);

  const flatMentionItems = React.useMemo(() => {
    return groupedMentions.flatMap((g) => g.items);
  }, [groupedMentions]);
  const itemCount =
    type === "@" ? flatMentionItems.length : commands.length + skills.length;

  useEffect(() => {
    setSelectedIndex((current) => (current === 0 ? current : 0));
  }, [itemIdentitySignature, query, retryable]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const selected = container.querySelector(
      `[data-mention-index="${selectedIndex}"]`,
    ) as HTMLElement | undefined;
    if (selected) {
      selected.scrollIntoView({ block: "nearest" });
    }
  }, [selectedIndex]);

  const activeOptionId =
    position && (selectedIndex === -1 ? retryable : selectedIndex < itemCount)
      ? optionId(selectedIndex)
      : undefined;
  useEffect(() => {
    onActiveOptionChange?.(activeOptionId);
  }, [activeOptionId, onActiveOptionChange]);
  useEffect(
    () => () => onActiveOptionChange?.(undefined),
    [onActiveOptionChange],
  );

  useImperativeHandle(ref, () => ({
    moveUp: () => {
      setSelectedIndex((prev) =>
        prev <= firstIndex ? Math.max(firstIndex, itemCount - 1) : prev - 1,
      );
    },
    moveDown: () => {
      setSelectedIndex((prev) =>
        prev >= itemCount - 1 ? firstIndex : prev + 1,
      );
    },
    getSelectedIndex: () => selectedIndex,
    getSelectedMention: () => flatMentionItems[selectedIndex] ?? null,
    getSelectedCommand: () => {
      if (type !== "/" || selectedIndex >= commands.length) return null;
      return commands[selectedIndex] ?? null;
    },
    activateRetry: () => {
      if (!retryable || selectedIndex !== -1) return false;
      onRetry!();
      return true;
    },
  }));

  const width = position
    ? Math.min(
        position.width ?? 640,
        window.innerWidth - COMPOSER_POPOVER_EDGE * 2,
      )
    : 0;
  const left = !position
    ? 0
    : alignToCaret
      ? clamp(
          (position.caretLeft ?? position.left) - CARET_POPOVER_INSET,
          CARET_POPOVER_EDGE,
          window.innerWidth - CARET_POPOVER_EDGE - width,
        )
      : clamp(
          position.left,
          COMPOSER_POPOVER_EDGE,
          window.innerWidth - COMPOSER_POPOVER_EDGE - width,
        );
  const top = position?.top ?? 0;
  const bottom = position?.bottom ?? top;

  const sideRef = useRef<"top" | "bottom" | null>(null);
  if (!position) sideRef.current = null;
  else
    sideRef.current ??= composerPopoverSide({
      top,
      bottom,
      viewportHeight: window.innerHeight,
      maxHeight: composerPopoverMaxHeight(),
    });

  const anchorRef = useRef<{ getBoundingClientRect: () => DOMRect }>({
    getBoundingClientRect: () => composerAnchorRect(0, 0, 0, 0),
  });
  anchorRef.current = {
    getBoundingClientRect: () => composerAnchorRect(left, top, bottom, width),
  };

  if (!position) return null;

  return (
    <Popover
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <PopoverAnchor virtualRef={anchorRef} />
      <PopoverContent
        ref={containerRef}
        side={sideRef.current ?? "top"}
        align="start"
        sideOffset={COMPOSER_POPOVER_GAP}
        collisionPadding={COMPOSER_POPOVER_EDGE}
        avoidCollisions={false}
        data-agent-native-composer-popover="true"
        data-agent-native-mention-popover="true"
        // Focus stays in the editor, which owns the arrow keys and Enter.
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onFocusOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          event.preventDefault();
          // An IME uses Escape to cancel its composition; leave that to it.
          if (event.isComposing || event.keyCode === 229) return;
          // This Escape is spent closing the panel; the editor and host must
          // not also act on it.
          event.stopPropagation();
          onClose();
        }}
        className={`overflow-y-auto p-1 ${COMPOSER_POPOVER_SURFACE_CLASS}`}
        style={{
          width,
          maxHeight: `min(27.5rem, var(--radix-popover-content-available-height, 27.5rem))`,
        }}
      >
        {type === "@" && error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 px-3 py-2 text-xs agent-kit-tone-warning"
          >
            <span>{error}</span>
            {onRetry && (
              <button
                type="button"
                id={optionId(-1)}
                tabIndex={-1}
                data-mention-index={-1}
                className={`shrink-0 rounded-[var(--agent-kit-radius-xs,0.25rem)] px-1.5 py-0.5 font-medium text-foreground ${
                  selectedIndex === -1 ? "bg-muted" : "hover:bg-accent"
                }`}
                onMouseEnter={() => setSelectedIndex(-1)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={onRetry}
              >
                {t("agentChat.common.retry", { defaultValue: "Retry" })}
              </button>
            )}
          </div>
        )}
        {isLoading && itemCount === 0 ? (
          <LoadingSkeleton />
        ) : itemCount === 0 && type === "@" && error ? null : itemCount ===
          0 ? (
          <div className="px-3 py-4 text-center text-xs text-muted-foreground">
            {type === "@" ? (
              query ? (
                t("agentChat.mentions.noResults", {
                  defaultValue: "No results found",
                })
              ) : (
                t("agentChat.mentions.typeToSearch", {
                  defaultValue: "Type to search...",
                })
              )
            ) : hint ? (
              <HintWithLink hint={hint} />
            ) : query ? (
              t("agentChat.mentions.noMatches", { defaultValue: "No matches" })
            ) : (
              t("agentChat.mentions.noCommands", {
                defaultValue: "No commands",
              })
            )}
          </div>
        ) : (
          <div
            role="listbox"
            id={listboxId}
            aria-label={
              type === "@"
                ? t("agentChat.composer.addContext", {
                    defaultValue: "Add context",
                  })
                : t("agentChat.mentions.commands", {
                    defaultValue: "Commands",
                  })
            }
          >
            {isLoading && <LoadingSkeletonRow />}
            {type === "@"
              ? (() => {
                  let flatIndex = 0;
                  return groupedMentions.map((group, groupIndex) => (
                    <div
                      key={group.section}
                      role="group"
                      aria-labelledby={`${listboxId}-group-${groupIndex}`}
                    >
                      <div
                        id={`${listboxId}-group-${groupIndex}`}
                        className={
                          stacked
                            ? "px-2.5 pb-1 pt-2 agent-kit-caption-copy font-medium uppercase tracking-wide text-muted-foreground"
                            : "px-3 pb-2 pt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground"
                        }
                      >
                        {sectionLabel(group.section)}
                      </div>
                      {group.items.map((item) => {
                        const idx = flatIndex++;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="option"
                            id={optionId(idx)}
                            aria-selected={idx === selectedIndex}
                            tabIndex={-1}
                            data-mention-index={idx}
                            data-mention-density={density}
                            className={`flex min-h-8 w-full min-w-0 cursor-pointer items-center gap-2 rounded-[var(--agent-kit-radius-xs,0.25rem)] px-2 py-1 text-start ${
                              idx === selectedIndex
                                ? "bg-muted text-foreground"
                                : "hover:bg-accent/50"
                            }`}
                            onMouseEnter={() => setSelectedIndex(idx)}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => onSelectMention(item)}
                          >
                            <MentionItemMedia
                              icon={item.icon}
                              media={item.media}
                              size={stacked ? "lg" : "md"}
                            />
                            {stacked ? (
                              <span className="flex min-w-0 flex-col overflow-hidden">
                                <span className="truncate text-sm font-medium leading-5">
                                  {item.label}
                                </span>
                                {item.description && (
                                  <span className="truncate text-sm leading-4 text-muted-foreground">
                                    {item.description}
                                  </span>
                                )}
                              </span>
                            ) : (
                              <>
                                <span className="min-w-0 truncate text-[0.8125rem] leading-4">
                                  {item.label}
                                </span>
                                {item.description && (
                                  <span
                                    data-mention-description
                                    className="ms-auto max-w-[60%] shrink-0 truncate text-[0.8125rem] leading-4 text-muted-foreground"
                                  >
                                    {item.description}
                                  </span>
                                )}
                              </>
                            )}
                            {showKeyHints && idx === selectedIndex ? (
                              <span
                                aria-hidden="true"
                                data-mention-key-hint
                                className="ms-auto shrink-0 text-[0.6875rem] leading-4 text-muted-foreground"
                              >
                                ↵
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  ));
                })()
              : (() => {
                  let idx = 0;
                  return (
                    <>
                      {commands.length > 0 && (
                        <div
                          role="group"
                          aria-labelledby={`${listboxId}-group-commands`}
                        >
                          <div
                            id={`${listboxId}-group-commands`}
                            className="px-2 pb-1 pt-1 agent-kit-micro-copy font-medium uppercase tracking-wide text-muted-foreground"
                          >
                            {t("agentChat.mentions.commands", {
                              defaultValue: "Commands",
                            })}
                          </div>
                          {commands.map((cmd) => {
                            const i = idx++;
                            return (
                              <button
                                key={cmd.name}
                                type="button"
                                role="option"
                                id={optionId(i)}
                                aria-selected={i === selectedIndex}
                                tabIndex={-1}
                                data-mention-index={i}
                                className={`flex min-h-8 w-full min-w-0 cursor-pointer items-center gap-2 rounded-[var(--agent-kit-radius-xs,0.25rem)] px-2 py-1 text-start ${
                                  i === selectedIndex
                                    ? "bg-muted text-foreground"
                                    : "hover:bg-accent/50"
                                }`}
                                onMouseEnter={() => setSelectedIndex(i)}
                                onClick={() => onSelectCommand?.(cmd)}
                              >
                                <CommandIcon icon={cmd.icon} />
                                <span className="min-w-0 truncate text-[0.8125rem] font-medium leading-4">
                                  /{cmd.name}
                                </span>
                                {cmd.description && (
                                  <span
                                    data-mention-description
                                    className="ms-auto max-w-[60%] shrink-0 truncate text-[0.8125rem] leading-4 text-muted-foreground"
                                  >
                                    {cmd.description}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {skills.length > 0 && (
                        <div
                          role={commands.length > 0 ? "group" : undefined}
                          aria-labelledby={
                            commands.length > 0
                              ? `${listboxId}-group-skills`
                              : undefined
                          }
                        >
                          {commands.length > 0 && (
                            <div
                              id={`${listboxId}-group-skills`}
                              className="px-2 pb-1 pt-1.5 agent-kit-micro-copy font-medium uppercase tracking-wide text-muted-foreground"
                            >
                              {t("agentChat.mentions.skills", {
                                defaultValue: "Skills",
                              })}
                            </div>
                          )}
                          <TooltipProvider delayDuration={200}>
                            {(skills as SkillResult[]).map((skill) => {
                              const i = idx++;
                              return (
                                <FullDescriptionTooltip
                                  key={skill.path}
                                  description={skill.description}
                                >
                                  <button
                                    type="button"
                                    role="option"
                                    id={optionId(i)}
                                    aria-selected={i === selectedIndex}
                                    tabIndex={-1}
                                    data-mention-index={i}
                                    className={`flex min-h-8 w-full min-w-0 cursor-pointer items-center gap-2 rounded-[var(--agent-kit-radius-xs,0.25rem)] px-2 py-1 text-start ${
                                      i === selectedIndex
                                        ? "bg-muted text-foreground"
                                        : "hover:bg-accent/50"
                                    }`}
                                    onMouseEnter={() => setSelectedIndex(i)}
                                    onClick={() => onSelectSkill(skill)}
                                  >
                                    <IconStack2 {...iconProps} />
                                    <span className="min-w-0 truncate text-[0.8125rem] font-medium leading-4">
                                      {skill.name}
                                    </span>
                                    {(skill.argumentHint ||
                                      skill.description) && (
                                      <span
                                        data-mention-description
                                        className="ms-auto max-w-[60%] shrink-0 truncate text-[0.8125rem] leading-4 text-muted-foreground"
                                      >
                                        {skill.argumentHint && (
                                          <span
                                            data-mention-argument-hint
                                            className="me-1.5 font-mono text-[0.75rem]"
                                          >
                                            {skill.argumentHint}
                                          </span>
                                        )}
                                        {skill.description}
                                      </span>
                                    )}
                                  </button>
                                </FullDescriptionTooltip>
                              );
                            })}
                          </TooltipProvider>
                        </div>
                      )}
                    </>
                  );
                })()}
          </div>
        )}
        {type === "@" && showKeyHints ? (
          <div
            aria-hidden="true"
            data-mention-key-hints
            className="mt-1 flex items-center gap-3 border-t border-border px-2 pt-1.5 pb-0.5 text-[0.6875rem] leading-4 text-muted-foreground"
          >
            <span>
              {t("agentChat.mentions.keyHintMove", {
                defaultValue: "↑↓ move",
              })}
            </span>
            <span>
              {t("agentChat.mentions.keyHintPick", { defaultValue: "↵ tag" })}
            </span>
            <span>
              {t("agentChat.mentions.keyHintClose", {
                defaultValue: "esc close",
              })}
            </span>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
});
