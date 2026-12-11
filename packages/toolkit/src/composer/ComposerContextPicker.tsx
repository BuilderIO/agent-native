import { IconArrowLeft } from "@tabler/icons-react";

import { IconButton } from "../ui/base-ui/button.js";
import {
  MenuGroup,
  MenuItem,
  MenuCheckboxItem,
  MenuLinkItem,
  MenuSeparator,
} from "../ui/base-ui/menu.js";
import { Skeleton } from "../ui/base-ui/skeleton.js";
import { ComposerContextMenuSearch } from "./ComposerContextMenuSearch.js";
import {
  useComposerContextPicker,
  type ComposerContextPickerConfig,
} from "./useComposerContextPicker.js";
export type {
  ComposerContextPickerConfig,
  ComposerContextPickerItem,
  ComposerContextPickerRequest,
  ComposerContextPickerResult,
  ComposerContextPickerSelection,
  ComposerContextPickerFooterAction,
} from "./useComposerContextPicker.js";

export function ComposerContextPicker({
  config,
  onClose,
}: {
  config: ComposerContextPickerConfig;
  onClose: () => void;
}) {
  const {
    t,
    stage,
    link,
    setLink,
    location,
    cursors,
    move,
    back,
    select,
    submitLink,
    loading,
    error,
    items,
    hasMore,
    retry,
    selecting,
    actionError,
    setActionError,
    result,
  } = useComposerContextPicker({ config, onClose });
  const footer = config.footerAction;
  return (
    <>
      <ComposerContextMenuSearch
        leading={
          stage === "results" && config.link ? (
            <IconButton
              type="button"
              variant="ghost"
              size="sm"
              aria-label={t("agentChat.composer.contextBack", {
                defaultValue: "Back",
              })}
              onClick={back}
            >
              <IconArrowLeft size={16} />
            </IconButton>
          ) : undefined
        }
        placeholder={
          stage === "link" ? config.link!.placeholder : config.searchPlaceholder
        }
        invalid={stage === "link" && Boolean(actionError)}
        value={stage === "link" ? link : location.search}
        onValueChange={(value) => {
          if (stage === "link") {
            setLink(value);
            setActionError(undefined);
          } else {
            cursors.current = [undefined];
            move({ search: value, page: 1, url: location.url });
          }
        }}
        onSubmit={stage === "link" ? submitLink : undefined}
      />
      <MenuGroup
        className="max-h-64 overflow-y-auto"
        aria-busy={stage === "results" && (loading || selecting)}
      >
        {stage === "link" ? (
          <>
            {actionError && (
              <>
                <div
                  role="alert"
                  className="p-3 text-sm text-status-warning-fg"
                >
                  {actionError.message}
                </div>
                {actionError.retry && (
                  <MenuItem
                    disabled={selecting}
                    closeOnClick={false}
                    onClick={() => {
                      actionError.retry?.();
                    }}
                  >
                    {t("agentChat.common.retry", { defaultValue: "Retry" })}
                  </MenuItem>
                )}
              </>
            )}
            <MenuItem
              closeOnClick={false}
              onClick={() => {
                submitLink();
              }}
            >
              {config.link!.submitLabel}
            </MenuItem>
          </>
        ) : (
          <>
            {error ? (
              <>
                <div
                  role="alert"
                  className="p-3 text-sm text-status-warning-fg"
                >
                  {error}
                </div>
                {retry && (
                  <MenuItem
                    disabled={loading || selecting}
                    closeOnClick={false}
                    onClick={() => {
                      retry();
                    }}
                  >
                    {t("agentChat.common.retry", { defaultValue: "Retry" })}
                  </MenuItem>
                )}
              </>
            ) : loading ? (
              <div
                role="status"
                aria-label={t("agentChat.composer.contextPending", {
                  defaultValue: "Loading context…",
                })}
                className="grid gap-1 p-1"
              >
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : (
              <>
                {!items.length && (
                  <div role="status" className="p-3 text-xs text-fg-muted">
                    {config.emptyMessage ??
                      t("agentChat.composer.noContextResults", {
                        defaultValue: "No matching context.",
                      })}
                  </div>
                )}
                {config.clearSelection && (
                  <MenuCheckboxItem
                    checked={!config.selectedIds?.length}
                    disabled={selecting}
                    closeOnClick={false}
                    onClick={() => {
                      void select();
                    }}
                  >
                    {config.clearSelection.label}
                  </MenuCheckboxItem>
                )}
                {items.map((item) => (
                  <MenuCheckboxItem
                    key={item.id}
                    checked={config.selectedIds?.includes(item.id) === true}
                    disabled={item.disabled || selecting}
                    closeOnClick={false}
                    onClick={() => {
                      void select(item);
                    }}
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {item.title}
                    </span>
                  </MenuCheckboxItem>
                ))}
              </>
            )}
            {(location.page > 1 || hasMore) && (
              <>
                {location.page > 1 && (
                  <MenuItem
                    disabled={loading || selecting}
                    closeOnClick={false}
                    onClick={() => {
                      move({
                        ...location,
                        page: location.page - 1,
                        cursor: cursors.current[location.page - 2],
                      });
                    }}
                  >
                    {t("agentChat.composer.contextPrevious", {
                      defaultValue: "Previous",
                    })}
                  </MenuItem>
                )}
                {hasMore && (
                  <MenuItem
                    disabled={loading || selecting || Boolean(error)}
                    closeOnClick={false}
                    onClick={() => {
                      cursors.current = [
                        ...cursors.current.slice(0, location.page),
                        result?.nextCursor,
                      ];
                      move({
                        ...location,
                        page: location.page + 1,
                        cursor: result?.nextCursor,
                      });
                    }}
                  >
                    {t("agentChat.composer.contextNext", {
                      defaultValue: "Next",
                    })}
                  </MenuItem>
                )}
              </>
            )}
          </>
        )}
      </MenuGroup>
      {footer && (
        <>
          <MenuSeparator />
          <MenuGroup>
            {footer.renderLink && !footer.disabled && !selecting ? (
              <MenuLinkItem
                render={footer.renderLink(
                  <>
                    {footer.icon && (
                      <span className="menu-item-leading">{footer.icon}</span>
                    )}
                    {footer.label}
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
              <MenuItem
                disabled={footer.disabled || selecting}
                leading={footer.icon}
                closeOnClick={false}
                onClick={() => {
                  void select("footer");
                }}
              >
                {footer.label}
              </MenuItem>
            )}
          </MenuGroup>
        </>
      )}
    </>
  );
}
