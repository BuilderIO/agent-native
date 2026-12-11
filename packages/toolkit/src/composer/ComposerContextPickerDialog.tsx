import { IconCheck, IconSearch } from "@tabler/icons-react";
import { useEffect, useId, useRef, useState } from "react";

import { TemplateLibraryGrid } from "../app-shell/TemplateLibraryGrid.js";
import {
  Autocomplete,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "../ui/base-ui/autocomplete.js";
import { Button, ButtonLink } from "../ui/base-ui/button.js";
import { Callout, CalloutText } from "../ui/base-ui/callout.js";
import { Checkbox } from "../ui/base-ui/checkbox.js";
import {
  Dialog,
  DialogPopup,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/base-ui/dialog.js";
import { Input, InputSlot } from "../ui/base-ui/input.js";
import { RadioGroup, Radio } from "../ui/base-ui/radio-group.js";
import { Skeleton } from "../ui/base-ui/skeleton.js";
import {
  useComposerContextPicker,
  type ComposerContextPickerConfig,
} from "./useComposerContextPicker.js";

export function ComposerContextPickerDialog({
  config,
  title,
  onClose,
  onRestoreFocus,
}: {
  config: ComposerContextPickerConfig;
  title: string;
  onClose: () => void;
  onRestoreFocus: () => void;
}) {
  const picker = useComposerContextPicker({ config, onClose });
  const { t, stage, link, selecting, loading, items, location } = picker;
  const presentation =
    typeof config.presentation === "object" ? config.presentation : undefined;
  const urlOnly = presentation?.mode === "url";
  const singleSelect = presentation?.mode === "single";
  const gallery =
    presentation?.mode !== "url" && presentation?.layout === "gallery";
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const searchDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [search, setSearch] = useState(location.search);
  const [searchDebouncing, setSearchDebouncing] = useState(false);
  const remoteGallery = gallery && Boolean(config.load);
  const remoteSearch =
    Boolean(config.load) && (gallery || presentation?.mode === "action");
  const searchPending =
    remoteSearch && (search !== location.search || searchDebouncing);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    input.current?.focus();
  }, [stage]);
  useEffect(() => {
    setSearch(location.search);
  }, [location.search]);
  useEffect(
    () => () => {
      if (searchDebounce.current) clearTimeout(searchDebounce.current);
    },
    [],
  );
  const validation = touched && link.trim() ? picker.linkError : undefined;
  const error = stage === "link" ? picker.actionError?.message : picker.error;
  const attach = t("agentChat.composer.contextAttach", {
    defaultValue: "Attach",
  });
  const canAttach =
    picker.selectedItems.length > 0 &&
    !loading &&
    !searchPending &&
    !selecting &&
    !error;
  const changeSearch = (value: string) => {
    setSearch(value);
    if (searchDebounce.current) clearTimeout(searchDebounce.current);
    if (remoteSearch) {
      setSearchDebouncing(true);
      searchDebounce.current = setTimeout(() => {
        searchDebounce.current = null;
        setSearchDebouncing(false);
        if (value === location.search) return;
        picker.cursors.current = [undefined];
        picker.move({
          search: value,
          page: 1,
          ...(location.url === undefined ? {} : { url: location.url }),
        });
      }, 200);
    } else {
      picker.cursors.current = [undefined];
      picker.move({
        search: value,
        page: 1,
        ...(location.url === undefined ? {} : { url: location.url }),
      });
    }
  };
  if (presentation?.mode === "action") {
    const groups = new Map<string, typeof items>();
    for (const item of items) {
      const group = item.group ?? "";
      groups.set(group, [...(groups.get(group) ?? []), item]);
    }
    return (
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DialogPopup
          aria-describedby={undefined}
          closeLabel={t("agentChat.common.close", { defaultValue: "Close" })}
          initialFocus={config.searchable === false ? true : input}
          finalFocus={() => {
            onRestoreFocus();
            return false;
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <Autocomplete
            aria-label={config.searchPlaceholder}
            inline
            open
            filter={null}
            value={remoteSearch ? search : location.search}
            onValueChange={(value, details) => {
              if (details.reason === "input-change") changeSearch(value);
            }}
          >
            {config.searchable !== false && (
              <AutocompleteInput
                ref={input}
                placeholder={config.searchPlaceholder}
              >
                <InputSlot side="left">
                  <IconSearch aria-hidden />
                </InputSlot>
              </AutocompleteInput>
            )}
            <div
              role="status"
              aria-live="polite"
              className={
                loading || searchPending || (!error && !items.length)
                  ? "p-3 text-fg"
                  : "sr-only"
              }
            >
              {loading || searchPending
                ? t("agentChat.composer.contextPending", {
                    defaultValue: "Loading context…",
                  })
                : !error && !items.length
                  ? (config.emptyMessage ??
                    t("agentChat.mentions.noResults", {
                      defaultValue: "No results found",
                    }))
                  : ""}
            </div>
            {error && !searchPending && !loading && (
              <Callout role="alert" color="danger">
                <CalloutText>{error}</CalloutText>
              </Callout>
            )}
            <AutocompleteList
              aria-label={title}
              className="max-h-72 overflow-y-auto"
            >
              {loading || searchPending || error || !items.length
                ? null
                : Array.from(groups)
                    .sort(([left], [right]) => left.localeCompare(right))
                    .map(([group, entries]) => (
                      <AutocompleteGroup key={group}>
                        {group && (
                          <AutocompleteGroupLabel>
                            {t(group, { defaultValue: group })}
                          </AutocompleteGroupLabel>
                        )}
                        {entries.map((item) => (
                          <AutocompleteItem
                            key={item.id}
                            value={item.id}
                            disabled={item.disabled || selecting}
                            onClick={() => {
                              void picker.select(item);
                            }}
                          >
                            {item.icon}
                            <span>{item.title}</span>
                          </AutocompleteItem>
                        ))}
                      </AutocompleteGroup>
                    ))}
            </AutocompleteList>
          </Autocomplete>
          {error && picker.retry && (
            <Button variant="outline" onClick={picker.retry}>
              {t("agentChat.common.retry", { defaultValue: "Retry" })}
            </Button>
          )}
          {config.footerAction && (
            <DialogFooter>
              {config.footerAction.renderLink &&
              !config.footerAction.disabled &&
              !selecting ? (
                <ButtonLink
                  variant="outline"
                  render={config.footerAction.renderLink(
                    config.footerAction.label,
                  )}
                />
              ) : (
                <Button
                  variant="outline"
                  disabled={config.footerAction.disabled || selecting}
                  onClick={() => {
                    void picker.select("footer");
                  }}
                >
                  {config.footerAction.label}
                </Button>
              )}
            </DialogFooter>
          )}
        </DialogPopup>
      </Dialog>
    );
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPopup
        style={
          gallery ? { width: "min(64rem, calc(100vw - 2rem))" } : undefined
        }
        aria-describedby={undefined}
        closeLabel={t("agentChat.common.close", { defaultValue: "Close" })}
        initialFocus={input}
        finalFocus={() => {
          onRestoreFocus();
          return false;
        }}
      >
        <DialogHeader>
          <DialogTitle className="min-w-0 break-words pe-6">
            {title}
          </DialogTitle>
        </DialogHeader>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            event.stopPropagation();
            if (selecting) return;
            if (stage === "link") picker.submitLink();
            else if (canAttach) void picker.select("batch");
          }}
        >
          {stage === "link" ? (
            <div className="grid gap-2">
              <label htmlFor={`${id}-url`}>
                {config.link?.label ??
                  t("agentChat.composer.contextUrlLabel", {
                    defaultValue: "URL",
                  })}
              </label>
              <Input
                ref={input}
                id={`${id}-url`}
                type="url"
                value={link}
                placeholder={config.link?.placeholder}
                aria-invalid={Boolean(validation)}
                aria-describedby={validation ? `${id}-validation` : undefined}
                disabled={selecting}
                onBlur={() => setTouched(true)}
                onChange={(event) => {
                  picker.setLink(event.target.value);
                  picker.setActionError(undefined);
                }}
              />
              {validation && (
                <p
                  id={`${id}-validation`}
                  className="text-sm text-status-warning-fg"
                >
                  {validation}
                </p>
              )}
            </div>
          ) : (
            <>
              <Input
                ref={input}
                type="search"
                aria-label={config.searchPlaceholder}
                placeholder={config.searchPlaceholder}
                value={remoteGallery ? search : location.search}
                onChange={(event) => changeSearch(event.target.value)}
              />
              {gallery ? (
                <div className="agent-context-reference-gallery max-h-96 overflow-y-auto p-1">
                  <TemplateLibraryGrid
                    items={items.map((item) => ({
                      ...item,
                      disabled:
                        item.disabled ||
                        (!singleSelect &&
                          config.selectedIds?.includes(item.id)),
                    }))}
                    loading={loading || searchPending}
                    error={error}
                    disabled={selecting || loading || searchPending}
                    onRetry={picker.retry}
                    labels={{
                      loading: t("agentChat.composer.contextPending", {
                        defaultValue: "Loading context…",
                      }),
                      empty:
                        config.emptyMessage ??
                        t("agentChat.composer.noContextResults", {
                          defaultValue: "No matching context.",
                        }),
                      retry: t("agentChat.common.retry", {
                        defaultValue: "Retry",
                      }),
                    }}
                    isSelected={(item) =>
                      config.selectedIds?.includes(item.id) === true ||
                      picker.selectedItems.some(
                        (selected) => selected.id === item.id,
                      )
                    }
                    onSelect={(item) => {
                      if (singleSelect) {
                        void picker.select(item);
                        return;
                      }
                      picker.toggleItem(
                        item,
                        !picker.selectedItems.some(
                          (selected) => selected.id === item.id,
                        ),
                      );
                    }}
                    renderPreview={(item) => (
                      <div className="pointer-events-none relative h-full overflow-hidden bg-fill-neutral">
                        {item.preview}
                        {(config.selectedIds?.includes(item.id) ||
                          picker.selectedItems.some(
                            (selected) => selected.id === item.id,
                          )) && (
                          <span
                            aria-hidden
                            className="absolute end-2 top-2 flex size-6 items-center justify-center rounded-full bg-fill-brand text-fg-on-brand"
                          >
                            <IconCheck className="size-4" />
                          </span>
                        )}
                      </div>
                    )}
                    renderMetadata={(item) => item.metadata}
                  />
                </div>
              ) : error ? null : loading ? (
                <div
                  className="grid gap-2"
                  role="status"
                  aria-label={t("agentChat.composer.contextPending", {
                    defaultValue: "Loading context…",
                  })}
                >
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : items.length && singleSelect ? (
                <RadioGroup
                  aria-label={config.searchPlaceholder}
                  value={config.selectedIds?.[0] ?? ""}
                  onValueChange={(value) => {
                    const item = items.find((option) => option.id === value);
                    if (item && !item.disabled && !loading && !selecting)
                      void picker.select(item);
                  }}
                  disabled={loading || selecting}
                  className="max-h-64 gap-2 overflow-y-auto"
                >
                  {items.map((item) => (
                    <label
                      key={item.id}
                      htmlFor={`${id}-${item.id}`}
                      className="flex cursor-pointer items-center gap-3 rounded-md border p-3"
                    >
                      <Radio
                        id={`${id}-${item.id}`}
                        value={item.id}
                        disabled={item.disabled}
                      />
                      <span className="min-w-0 truncate">{item.title}</span>
                    </label>
                  ))}
                </RadioGroup>
              ) : items.length ? (
                <div className="grid max-h-64 gap-3 overflow-y-auto">
                  {items.map((item) => {
                    const attached =
                      config.selectedIds?.includes(item.id) === true;
                    return (
                      <div key={item.id} className="flex items-center gap-2">
                        <Checkbox
                          id={`${id}-${item.id}`}
                          checked={
                            attached ||
                            picker.selectedItems.some(
                              (selected) => selected.id === item.id,
                            )
                          }
                          disabled={attached || item.disabled || selecting}
                          onCheckedChange={(checked) =>
                            picker.toggleItem(item, checked === true)
                          }
                        />
                        <label
                          className="min-w-0 break-words"
                          htmlFor={`${id}-${item.id}`}
                        >
                          {item.title}
                        </label>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p role="status" className="text-sm text-fg-muted">
                  {config.emptyMessage ??
                    t("agentChat.composer.noContextResults", {
                      defaultValue: "No matching context.",
                    })}
                </p>
              )}
              {stage === "results" && config.clearSelection && (
                <Button
                  type="button"
                  variant="ghost"
                  className="justify-start"
                  disabled={selecting}
                  onClick={() => void picker.select()}
                >
                  {config.clearSelection.label}
                </Button>
              )}
              {(location.page > 1 || picker.hasMore) && (
                <div className="flex gap-2">
                  {location.page > 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={loading || searchPending || selecting}
                      onClick={() =>
                        picker.move({
                          ...location,
                          page: location.page - 1,
                          cursor: picker.cursors.current[location.page - 2],
                        })
                      }
                    >
                      {t("agentChat.composer.contextPrevious", {
                        defaultValue: "Previous",
                      })}
                    </Button>
                  )}
                  {picker.hasMore && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={
                        loading || searchPending || selecting || Boolean(error)
                      }
                      onClick={() => {
                        picker.cursors.current = [
                          ...picker.cursors.current.slice(0, location.page),
                          picker.result?.nextCursor,
                        ];
                        picker.move({
                          ...location,
                          page: location.page + 1,
                          cursor: picker.result?.nextCursor,
                        });
                      }}
                    >
                      {t("agentChat.composer.contextNext", {
                        defaultValue: "Next",
                      })}
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
          {error && !gallery && (
            <Callout role="alert" color="danger">
              <CalloutText>{error}</CalloutText>
            </Callout>
          )}
          <DialogFooter>
            {config.footerAction &&
              (config.footerAction.renderLink &&
              !config.footerAction.disabled &&
              !selecting ? (
                <ButtonLink
                  variant="outline"
                  render={config.footerAction.renderLink(
                    <>
                      {config.footerAction.icon}
                      {config.footerAction.label}
                    </>,
                  )}
                  onClick={(event) => {
                    if (
                      event.button === 0 &&
                      !event.metaKey &&
                      !event.ctrlKey &&
                      !event.shiftKey &&
                      !event.altKey
                    )
                      onClose();
                  }}
                />
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  disabled={config.footerAction.disabled || selecting}
                  onClick={() => void picker.select("footer")}
                >
                  {config.footerAction.icon}
                  {config.footerAction.label}
                </Button>
              ))}
            {error &&
              !gallery &&
              (stage === "link" ? picker.actionError?.retry : picker.retry) && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={selecting || (stage === "results" && loading)}
                  onClick={() => {
                    if (stage === "link") picker.actionError?.retry?.();
                    else picker.retry?.();
                  }}
                >
                  {t("agentChat.common.retry", { defaultValue: "Retry" })}
                </Button>
              )}
            {stage === "results" && config.link && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setTouched(false);
                  picker.back();
                }}
              >
                {t("agentChat.composer.contextBack", { defaultValue: "Back" })}
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose}>
              {t("agentChat.common.cancel", { defaultValue: "Cancel" })}
            </Button>
            {!(stage === "results" && singleSelect) && (
              <Button
                type="submit"
                disabled={
                  stage === "link"
                    ? selecting || Boolean(picker.linkError)
                    : !canAttach
                }
              >
                {stage === "link" && !urlOnly
                  ? t("agentChat.common.continue", {
                      defaultValue: "Continue",
                    })
                  : attach}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
