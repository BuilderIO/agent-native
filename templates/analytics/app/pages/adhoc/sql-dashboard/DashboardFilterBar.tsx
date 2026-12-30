import { useT } from "@agent-native/core/client/i18n";
import type {
  DashboardFilter,
  FilterPreset,
  FilterPresetEdit,
} from "@agent-native/toolkit/dashboard/sql-dashboard-types";
import {
  IconCheck,
  IconChevronDown,
  IconDeviceFloppy,
  IconFilterOff,
  IconPencil,
  IconPlus,
  IconTrash,
  IconUser,
} from "@tabler/icons-react";
import {
  Component,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
  type RefObject,
} from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { MenuSearchInput } from "@/components/ui/command";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { DateRangeInput } from "../_shared/components/DateRangeInput";
import {
  NameDraftDashboardContext,
  useDashboardNameDraft,
} from "./DashboardNameDrafts";
import {
  customRangeStartingBounds,
  FILTER_PARAM_PREFIX,
  isDateRangePresetFilter,
  MAX_FILTER_PRESETS,
  MULTI_SELECT_EMPTY,
  resolveDefault,
  resolveFilterVars,
  usableFilterPresets,
} from "./filter-vars";
import { useFilterSearchParams } from "./use-filter-search-params";

export { FILTER_PARAM_PREFIX, resolveFilterVars } from "./filter-vars";

export interface DashboardSavedView {
  id: string;
  filters: Record<string, string>;
  isDefault?: boolean;
}

// Reset returns to the saved view open in the URL (filter edits keep `view`), so
// editing a view and resetting lands back on it. With no view open it goes where
// a fresh load does: the default view, otherwise each filter's own default.
export function resetTargetView(
  views: readonly DashboardSavedView[],
  searchParams: URLSearchParams,
): DashboardSavedView | undefined {
  const viewId = searchParams.get("view");
  return (
    views.find((view) => view.id === viewId) ??
    views.find((view) => view.isDefault)
  );
}

const NO_VIEWS: readonly DashboardSavedView[] = [];

// Compare resolved values, not param presence: a URL that spells out a default
// (f_timeRange=30d) still matches.
export function filtersMatchView(
  filters: DashboardFilter[],
  searchParams: URLSearchParams,
  view: DashboardSavedView | undefined,
): boolean {
  const current = resolveFilterVars(
    filters,
    (key) => searchParams.get(FILTER_PARAM_PREFIX + key) ?? "",
  );
  const target = resolveFilterVars(
    filters,
    (key) => view?.filters[FILTER_PARAM_PREFIX + key] ?? "",
  );
  return Object.keys(target).every((key) => current[key] === target[key]);
}

export function resetFilterParams(
  prev: URLSearchParams,
  view: DashboardSavedView | undefined,
): URLSearchParams {
  const next = new URLSearchParams(prev);
  for (const key of Array.from(next.keys())) {
    if (key.startsWith(FILTER_PARAM_PREFIX)) next.delete(key);
  }
  if (view) {
    for (const [key, value] of Object.entries(view.filters)) {
      if (value) next.set(key, value);
    }
    next.set("view", view.id);
  } else {
    next.delete("view");
  }
  return next;
}

export function extractFilterParams(
  filters: DashboardFilter[],
  searchParams: URLSearchParams,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const f of filters) {
    if (f.type === "date-range") {
      const startKey = f.id + "Start";
      const endKey = f.id + "End";
      const sv = searchParams.get(FILTER_PARAM_PREFIX + startKey);
      const ev = searchParams.get(FILTER_PARAM_PREFIX + endKey);
      if (sv) result[FILTER_PARAM_PREFIX + startKey] = sv;
      if (ev) result[FILTER_PARAM_PREFIX + endKey] = ev;
    } else {
      const v = searchParams.get(FILTER_PARAM_PREFIX + f.id);
      if (v) result[FILTER_PARAM_PREFIX + f.id] = v;
      if (isDateRangePresetFilter(f)) {
        for (const key of [f.id + "Start", f.id + "End"]) {
          const value = searchParams.get(FILTER_PARAM_PREFIX + key);
          if (value) result[FILTER_PARAM_PREFIX + key] = value;
        }
      }
    }
  }
  return result;
}

interface DashboardFilterBarProps {
  filters: DashboardFilter[];
  // Narrows only the controls drawn. Saved views, Reset and the changed test
  // keep reading every filter, so a view keeps other tabs' selections.
  visibleFilterIds?: ReadonlySet<string> | null;
  /** Rendered after the filters, inside the part of the bar that collapses. */
  trailing?: ReactNode;
  loadedDashboardId?: string | null;
  // null while the saved views load or after they fail: Reset cannot know its target, so it stays hidden.
  views?: readonly DashboardSavedView[] | null;
  // While a cached list refetches it can still hold a deleted view, so Reset is
  // disabled rather than put that view's id back in the URL.
  viewsRefreshing?: boolean;
  onSaveView?:
    | ((
        name: string,
        filters: Record<string, string>,
        isDefault: boolean,
      ) => void | Promise<void>)
    | undefined;
  // Passed only in edit mode: a preset changes the dashboard for everyone who
  // can see it, so view mode never offers to add, rename or delete one.
  onEditPreset?:
    | ((filterId: string, edit: FilterPresetEdit) => void)
    | undefined;
  shared?: boolean;
}

interface BusyFocusBoundaryProps extends ComponentPropsWithoutRef<
  typeof Collapsible
> {
  busy: boolean;
  barRef: RefObject<HTMLDivElement | null>;
}

class BusyFocusBoundary extends Component<
  BusyFocusBoundaryProps,
  unknown,
  boolean
> {
  override getSnapshotBeforeUpdate(previous: BusyFocusBoundaryProps) {
    const bar = this.props.barRef.current;
    // Chromium can blur a disabled native control during DOM mutation, before
    // layout effects can inspect which element owned focus.
    return (
      !previous.busy &&
      this.props.busy &&
      !!bar?.contains(bar.ownerDocument.activeElement)
    );
  }

  override componentDidUpdate(
    _previous: BusyFocusBoundaryProps,
    _state: unknown,
    ownedFocus: boolean,
  ) {
    if (!ownedFocus) return;
    const bar = this.props.barRef.current;
    if (!bar) return;
    const active = bar.ownerDocument.activeElement;
    if (active === bar.ownerDocument.body || bar.contains(active)) {
      bar.focus({ preventScroll: true });
    }
  }

  override render() {
    const { busy: _busy, barRef, ...props } = this.props;
    return <Collapsible {...props} ref={barRef} />;
  }
}

export function DashboardFilterBar(props: DashboardFilterBarProps) {
  return (
    <NameDraftDashboardContext value={props.loadedDashboardId ?? null}>
      <DashboardFilterBarContent {...props} />
    </NameDraftDashboardContext>
  );
}

function DashboardFilterBarContent({
  filters,
  visibleFilterIds,
  trailing,
  loadedDashboardId,
  views = NO_VIEWS,
  viewsRefreshing = false,
  onSaveView,
  onEditPreset,
  shared = false,
}: DashboardFilterBarProps) {
  const t = useT();
  const [searchParams, setSearchParams, filtersBusy, canUpdateFilters] =
    useFilterSearchParams(loadedDashboardId);
  const barRef = useRef<HTMLDivElement>(null);
  const restoreBusyFocus = (event: Event) => {
    // An overlay's unmount callback can retain its pre-navigation render.
    const bar = barRef.current;
    if (bar?.getAttribute("aria-busy") !== "true") return;
    event.preventDefault();
    const active = bar.ownerDocument.activeElement;
    // Radix dispatches on the closing focus scope, possibly after it detaches.
    if (
      active === bar.ownerDocument.body ||
      (event.target instanceof HTMLElement && event.target.contains(active))
    ) {
      bar.focus({ preventScroll: true });
    }
  };
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [
    { name: viewName, isDefault: setAsDefault },
    setViewDraft,
    completeViewSave,
  ] = useDashboardNameDraft("view", { name: "", isDefault: false });
  const [savingView, setSavingView] = useState(false);
  const defaultCheckboxId = useId();
  const [filtersOpen, setFiltersOpen] = useState(true);
  useEffect(() => {
    if (!filtersBusy) return;
    setSaveDialogOpen(false);
  }, [filtersBusy]);
  const uniqueFilters = useMemo(() => {
    const seen = new Set<string>();
    const duplicates = new Set<string>();
    const unique: DashboardFilter[] = [];
    for (const filter of filters) {
      if (seen.has(filter.id)) {
        duplicates.add(filter.id);
        continue;
      }
      seen.add(filter.id);
      unique.push(filter);
    }
    if (duplicates.size > 0) {
      console.warn(
        `[DashboardFilterBar] Skipped duplicate filter ids: ${Array.from(duplicates).join(", ")}`,
      );
    }
    return unique;
  }, [filters]);

  const drawnFilters = visibleFilterIds
    ? uniqueFilters.filter((f) => visibleFilterIds.has(f.id))
    : uniqueFilters;

  const getParam = useCallback(
    (key: string) => searchParams.get(FILTER_PARAM_PREFIX + key) ?? "",
    [searchParams],
  );

  const setParam = useCallback(
    (updates: Record<string, string>) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(updates)) {
          const param = FILTER_PARAM_PREFIX + key;
          if (value) next.set(param, value);
          else next.delete(param);
        }
        return next;
      });
    },
    [setSearchParams],
  );

  const resetFilters = useCallback(() => {
    if (!views) return;
    setSearchParams((prev) =>
      resetFilterParams(prev, resetTargetView(views, prev)),
    );
  }, [views, setSearchParams]);

  const handleSaveView = useCallback(async () => {
    if (!canUpdateFilters() || !viewName.trim() || !onSaveView || savingView)
      return;
    setSavingView(true);
    try {
      const currentFilters = extractFilterParams(uniqueFilters, searchParams);
      await onSaveView(viewName.trim(), currentFilters, setAsDefault);
      completeViewSave();
      setSaveDialogOpen(false);
    } catch (error) {
      toast.error(
        t("sqlDashboard.saveViewFailedWithMessage", {
          message:
            error instanceof Error
              ? error.message
              : t("sqlDashboard.saveViewFailed"),
        }),
      );
    } finally {
      setSavingView(false);
    }
  }, [
    canUpdateFilters,
    viewName,
    onSaveView,
    savingView,
    uniqueFilters,
    searchParams,
    setAsDefault,
    completeViewSave,
    t,
  ]);

  const vars = useMemo(
    () => resolveFilterVars(uniqueFilters, getParam),
    [uniqueFilters, getParam],
  );

  // Reset, the only-you label and Save view share this one test: the label's
  // tooltip offers saving a view, so the button must show whenever it does.
  const filtersChanged =
    views !== null &&
    !filtersMatchView(
      uniqueFilters,
      searchParams,
      resetTargetView(views, searchParams),
    );

  return (
    <>
      <BusyFocusBoundary
        busy={filtersBusy}
        barRef={barRef}
        role="group"
        aria-label={t("sqlDashboard.filters")}
        aria-busy={filtersBusy}
        title={filtersBusy ? t("sqlDashboard.updating") : undefined}
        tabIndex={-1}
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        className="group @container rounded-lg bg-card px-3 py-2"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <span className="self-center text-xs font-medium text-muted-foreground group-data-[state=open]:hidden">
            {t("sqlDashboard.filters")}
          </span>
          <CollapsibleContent className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-3 items-end">
              {drawnFilters.map((f) => (
                <FilterControl
                  key={f.id}
                  filter={f}
                  disabled={filtersBusy}
                  onCloseAutoFocus={restoreBusyFocus}
                  vars={vars}
                  hasParam={(key) =>
                    searchParams.has(FILTER_PARAM_PREFIX + key)
                  }
                  setValue={(updates) => setParam(updates)}
                  onEditPreset={
                    onEditPreset &&
                    ((edit) => {
                      if (!canUpdateFilters()) return false;
                      onEditPreset(f.id, edit);
                      return true;
                    })
                  }
                  shared={shared}
                />
              ))}
              {trailing}
            </div>
          </CollapsibleContent>
          <div className="flex shrink-0 items-center gap-1 self-center">
            <div className="flex items-center gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 group-data-[state=closed]:opacity-100">
              {onSaveView && filtersChanged && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs text-muted-foreground hover:text-primary"
                  disabled={filtersBusy}
                  onClick={() => setSaveDialogOpen(true)}
                >
                  <IconDeviceFloppy className="h-3 w-3 mr-1" />
                  {t("sqlDashboard.saveView")}
                </Button>
              )}
              <CollapsibleTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
                  disabled={filtersBusy}
                  aria-label={
                    filtersOpen
                      ? t("sqlDashboard.collapseFilters")
                      : t("sqlDashboard.expandFilters")
                  }
                >
                  {filtersOpen
                    ? t("sqlDashboard.hide")
                    : t("sqlDashboard.show")}
                  <IconChevronDown
                    className={cn(
                      "ml-1 h-3 w-3 transition-transform",
                      filtersOpen && "rotate-180",
                    )}
                  />
                </Button>
              </CollapsibleTrigger>
            </div>
            {/* Outside the hover group on purpose: hidden until hover, people missed it. */}
            {filtersChanged && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={0}
                    className="flex items-center gap-1 px-2 text-xs text-muted-foreground"
                  >
                    <IconUser className="h-3 w-3" />
                    {/* Below this bar width the text pushes four filters onto a
                        second row each time a filter changes, moving the page. */}
                    <span className="sr-only @min-[68rem]:not-sr-only">
                      {t("dashboardFilterScope.onlyYou")}
                    </span>
                  </span>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  {onSaveView
                    ? t("dashboardFilterScope.hintSaveView")
                    : t("dashboardFilterScope.hint")}
                </TooltipContent>
              </Tooltip>
            )}
            {filtersChanged && (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
                disabled={filtersBusy || viewsRefreshing}
                onClick={resetFilters}
              >
                <IconFilterOff className="h-3 w-3 mr-1" />
                {t("sqlDashboard.resetFilters")}
              </Button>
            )}
          </div>
        </div>
      </BusyFocusBoundary>

      <Dialog
        open={saveDialogOpen && !filtersBusy}
        onOpenChange={(open) => {
          setSaveDialogOpen(open && !filtersBusy);
          if (!open && !filtersBusy) {
            setViewDraft({ name: "", isDefault: false });
          }
        }}
      >
        <DialogContent
          hidden={filtersBusy}
          inert={filtersBusy}
          className="sm:max-w-[400px]"
          onCloseAutoFocus={restoreBusyFocus}
        >
          <DialogHeader>
            <DialogTitle>{t("sqlDashboard.saveAsView")}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Input
              disabled={filtersBusy}
              placeholder={t("sqlDashboard.viewNameRecentPlaceholder")}
              value={viewName}
              onChange={(e) => {
                const name = e.target.value;
                setViewDraft((draft) => ({ ...draft, name }));
              }}
              onKeyDown={(e) => e.key === "Enter" && void handleSaveView()}
              autoFocus
            />
            <label
              htmlFor={defaultCheckboxId}
              className="mt-3 flex cursor-pointer items-center gap-2 text-sm"
            >
              <Checkbox
                disabled={filtersBusy}
                id={defaultCheckboxId}
                checked={setAsDefault}
                onCheckedChange={(checked) =>
                  setViewDraft((draft) => ({
                    ...draft,
                    isDefault: checked === true,
                  }))
                }
              />
              <span>{t("sqlDashboard.setAsDefault")}</span>
            </label>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSaveDialogOpen(false);
                setViewDraft({ name: "", isDefault: false });
              }}
              disabled={filtersBusy || savingView}
            >
              {t("sidebar.cancel")}
            </Button>
            <Button
              size="sm"
              onClick={() => void handleSaveView()}
              disabled={filtersBusy || !viewName.trim() || savingView}
            >
              {savingView ? t("sqlDashboard.saving") : t("explorer.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function MultiSelectOption({
  label,
  checked,
  onCheckedChange,
  onOnly,
  onlyLabel,
  onlyAriaLabel,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  onOnly: () => void;
  onlyLabel: string;
  onlyAriaLabel: string;
}) {
  const id = useId();
  return (
    <li className="group/option flex min-w-0 items-center gap-2 rounded-sm px-2 py-1.5 text-xs hover:bg-accent">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(next) => onCheckedChange(next === true)}
      />
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer truncate">
        {label}
      </label>
      <span className="inline-flex">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onOnly}
          aria-label={onlyAriaLabel}
        >
          {onlyLabel}
        </Button>
      </span>
    </li>
  );
}

// What the name form is open for: a new group, or the group named label.
type GroupNaming = { kind: "add" } | { kind: "rename"; label: string };

function MultiSelectFilter({
  filter,
  value,
  setValue,
  onEditPreset,
  shared,
  disabled,
  onCloseAutoFocus,
}: {
  filter: DashboardFilter;
  value: string;
  setValue: (updates: Record<string, string>) => void;
  onEditPreset?: (edit: FilterPresetEdit) => boolean;
  shared: boolean;
  disabled: boolean;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const t = useT();
  const labelId = useId();
  const triggerId = useId();
  const optionsListId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [naming, setNaming] = useState<GroupNaming | null>(null);
  const [groupName, setGroupName] = useDashboardNameDraft<string>(
    "preset",
    "",
    filter.id,
  );
  useEffect(() => {
    if (!disabled) return;
    setOpen(false);
    setQuery("");
    // Busy keeps a new group's unsaved name. A rename restarts from its
    // group's name, so its draft goes rather than turning up in Save as group.
    if (naming?.kind === "rename") setGroupName("");
    setNaming(null);
  }, [disabled]);
  const searchInputRef = useRef<HTMLInputElement>(null);
  // Save as group or Rename group, whichever opened the name form.
  const namingButtonRef = useRef<HTMLButtonElement | null>(null);
  const refocusNamingButtonRef = useRef(false);
  useEffect(() => {
    if (naming || !refocusNamingButtonRef.current) return;
    refocusNamingButtonRef.current = false;
    namingButtonRef.current?.focus();
  }, [naming]);
  // A save unmounts the name form, and a rejected save then unmounts the group
  // it showed. Until the dropdown closes, focus that falls to the page goes to
  // the saved group, or back to Save as group once that group is gone.
  const savedPresetLabelRef = useRef<string | null>(null);
  const focusIfLost = (button: HTMLButtonElement | null) => {
    if (button && document.activeElement === document.body) button.focus();
  };
  const seenOptionValues = new Set<string>();
  const options = (filter.options ?? []).filter((option) => {
    if (seenOptionValues.has(option.value)) return false;
    seenOptionValues.add(option.value);
    return true;
  });
  // Values are comma-joined in the URL, so option values must not contain ",".
  const selected = value.split(",").filter(Boolean);
  const selectedSet = new Set(selected);
  const allOptionsSelected =
    options.length > 0 &&
    selectedSet.size === options.length &&
    options.every((option) => selectedSet.has(option.value));
  // Keep URL values with no matching option visible so the trigger never says "All" over a filtered query.
  const selectedLabels = selected.map(
    (selectedValue) =>
      options.find((option) => option.value === selectedValue)?.label ??
      selectedValue,
  );
  const presets = usableFilterPresets(filter.presets, seenOptionValues);
  const presetSelected = (preset: FilterPreset) =>
    new Set(preset.values).size === selectedSet.size &&
    preset.values.every((presetValue) => selectedSet.has(presetValue));
  const selectedPreset = presets.find(presetSelected);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredOptions = normalizedQuery
    ? options.filter(
        (option) =>
          option.label.toLocaleLowerCase().includes(normalizedQuery) ||
          option.value.toLocaleLowerCase().includes(normalizedQuery),
      )
    : options;
  const noFilteredOptions = filteredOptions.length === 0;
  const allFilteredOptionsSelected =
    !noFilteredOptions &&
    filteredOptions.every((option) => selectedSet.has(option.value));

  const setSelected = (next: string[]) =>
    setValue({
      [filter.id]: next.length > 0 ? next.join(",") : MULTI_SELECT_EMPTY,
    });
  const selectAllFiltered = () =>
    setSelected(
      Array.from(
        new Set([
          ...selected,
          ...filteredOptions.map((option) => option.value),
        ]),
      ),
    );
  const applyPreset = (preset: FilterPreset) => {
    setSelected(Array.from(new Set(preset.values)));
    setOpen(false);
    setQuery("");
  };
  const toggle = (optionValue: string, checked: boolean) =>
    setSelected(
      checked
        ? Array.from(new Set([...selected, optionValue]))
        : selected.filter((value) => value !== optionValue),
    );

  // A save rejects a value with no option, so a URL-only value rules a group out.
  const canSaveGroup =
    onEditPreset !== undefined &&
    presets.length < MAX_FILTER_PRESETS &&
    !normalizedQuery &&
    selectedSet.size >= 2 &&
    !allOptionsSelected &&
    !selectedPreset &&
    selected.every((selectedValue) => seenOptionValues.has(selectedValue));
  // Rename and delete act on the group the selection matches, as Save as group
  // acts on a selection that matches none.
  const canEditGroup =
    onEditPreset !== undefined &&
    !normalizedQuery &&
    selectedPreset !== undefined;
  // Rename stays on the group it opened on: a selection that moves to another
  // group closes the form rather than renaming that group.
  const renaming =
    naming?.kind === "rename" &&
    canEditGroup &&
    selectedPreset?.label === naming.label
      ? selectedPreset
      : undefined;
  const nameFormOpen =
    (naming?.kind === "add" && canSaveGroup) || renaming !== undefined;
  const trimmedGroupName = groupName.trim();
  const groupNameTaken = presets.some(
    (preset) => preset !== renaming && preset.label === trimmedGroupName,
  );
  const groupNameUnchanged = renaming?.label === trimmedGroupName;
  const stopNaming = () => {
    setNaming(null);
    setGroupName("");
  };
  // A name form that can no longer show is over, so coming back to its
  // selection never brings back a draft the user walked away from.
  const nameFormLost = naming !== null && !nameFormOpen;
  useEffect(() => {
    if (nameFormLost) stopNaming();
  }, [nameFormLost]);
  const saveGroupName = () => {
    if (
      !onEditPreset ||
      !trimmedGroupName ||
      groupNameTaken ||
      groupNameUnchanged
    ) {
      return;
    }
    if (renaming) {
      if (
        !onEditPreset({
          kind: "rename",
          label: renaming.label,
          newLabel: trimmedGroupName,
        })
      )
        return;
      refocusNamingButtonRef.current = true;
    } else {
      if (
        !onEditPreset({
          kind: "add",
          preset: {
            label: trimmedGroupName,
            values: options
              .filter((option) => selectedSet.has(option.value))
              .map((option) => option.value),
          },
        })
      )
        return;
      savedPresetLabelRef.current = trimmedGroupName;
    }
    stopNaming();
  };
  const deleteGroup = () => {
    if (!onEditPreset || !selectedPreset) return;
    // Delete group unmounts with the group, so focus moves first.
    searchInputRef.current?.focus();
    onEditPreset({ kind: "delete", label: selectedPreset.label });
  };

  return (
    <div className="flex flex-col gap-1">
      <label id={labelId} className="text-xs text-muted-foreground font-medium">
        {filter.label}
      </label>
      <Popover
        open={open && !disabled}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen && !disabled);
          if (nextOpen || disabled) return;
          savedPresetLabelRef.current = null;
          setQuery("");
          stopNaming();
        }}
      >
        <PopoverTrigger asChild>
          <Button
            disabled={disabled}
            id={triggerId}
            aria-labelledby={`${labelId} ${triggerId}`}
            variant="outline"
            size="sm"
            className="w-40 justify-start"
          >
            <span className="min-w-0 truncate">
              {allOptionsSelected
                ? t("sqlDashboard.allValues")
                : selectedPreset
                  ? selectedPreset.label
                  : selectedLabels.length > 0
                    ? selectedLabels.join(", ")
                    : t("sqlDashboard.allValues")}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent
          hidden={disabled}
          inert={disabled}
          onCloseAutoFocus={onCloseAutoFocus}
          align="start"
          // Room for Select all, a preset and Clear all on one row.
          className={presets.length > 0 ? "w-72" : "w-64"}
          onEscapeKeyDown={(event) => {
            if (!nameFormOpen) return;
            // Escape in the name field backs out of naming, not the dropdown.
            event.preventDefault();
            refocusNamingButtonRef.current = true;
            stopNaming();
          }}
        >
          <MenuSearchInput
            ref={searchInputRef}
            aria-controls={optionsListId}
            aria-label={t("sqlDashboard.searchValues")}
            placeholder={t("sqlDashboard.searchValues")}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
          {/* Presets wrap inside their own column, so Select all and Clear all
              keep their places on the first line however many groups exist. */}
          <div className="flex items-start gap-1 border-b px-2 py-1.5">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="shrink-0"
              disabled={noFilteredOptions || allFilteredOptionsSelected}
              onClick={selectAllFiltered}
            >
              {t("sqlDashboard.selectAll")}
            </Button>
            {presets.length > 0 && !normalizedQuery && (
              <div
                role="group"
                aria-label={t("sqlDashboard.presets")}
                className="flex min-w-0 flex-1 flex-wrap items-center gap-1"
              >
                {presets.map((preset) => {
                  const active = presetSelected(preset);
                  return (
                    <Button
                      key={preset.label}
                      ref={(button) => {
                        if (savedPresetLabelRef.current === preset.label) {
                          focusIfLost(button);
                        }
                      }}
                      type="button"
                      variant="ghost"
                      size="xs"
                      aria-pressed={active}
                      className={cn(
                        "min-w-0 max-w-full",
                        active && "bg-accent",
                      )}
                      onClick={() => applyPreset(preset)}
                    >
                      {active && <IconCheck />}
                      <span className="min-w-0 truncate">{preset.label}</span>
                    </Button>
                  );
                })}
              </div>
            )}
            {selected.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="ml-auto shrink-0"
                onClick={() => setSelected([])}
              >
                {t("sqlDashboard.clearAll")}
              </Button>
            )}
          </div>
          <div id={optionsListId}>
            {!noFilteredOptions && (
              <ul
                aria-label={filter.label}
                className="max-h-60 list-none overflow-y-auto p-1"
              >
                {filteredOptions.map((option) => (
                  <MultiSelectOption
                    key={option.value}
                    label={option.label}
                    checked={selectedSet.has(option.value)}
                    onCheckedChange={(checked) => toggle(option.value, checked)}
                    onOnly={() => setSelected([option.value])}
                    onlyLabel={t("sqlDashboard.selectOnly")}
                    onlyAriaLabel={t("sqlDashboard.selectOnlyValue", {
                      value: option.label,
                    })}
                  />
                ))}
              </ul>
            )}
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className={
                noFilteredOptions
                  ? "px-2 py-4 text-center text-xs text-muted-foreground"
                  : "sr-only"
              }
            >
              {noFilteredOptions ? t("sqlDashboard.noValuesFound") : ""}
            </div>
          </div>
          {(canSaveGroup || canEditGroup) && (
            <div className="border-t p-1">
              {nameFormOpen ? (
                <form
                  className="flex flex-col gap-1 p-0.5"
                  onSubmit={(event) => {
                    event.preventDefault();
                    saveGroupName();
                  }}
                >
                  {/* The name gets the full width: beside "Save for everyone"
                      (longer still in most locales) it would scroll out of view. */}
                  <Input
                    size="sm"
                    autoFocus
                    onFocus={(event) => event.currentTarget.select()}
                    value={groupName}
                    onChange={(event) => setGroupName(event.target.value)}
                    placeholder={t("sqlDashboard.groupName")}
                    aria-label={t("sqlDashboard.groupName")}
                    aria-invalid={groupNameTaken}
                  />
                  {groupNameTaken && (
                    <p role="alert" className="px-1 text-xs text-destructive">
                      {t("sqlDashboard.groupNameTaken")}
                    </p>
                  )}
                  <Button
                    type="submit"
                    size="sm"
                    className="self-end"
                    disabled={
                      !trimmedGroupName || groupNameTaken || groupNameUnchanged
                    }
                  >
                    {shared
                      ? t("sqlDashboard.saveForEveryone")
                      : t("explorer.save")}
                  </Button>
                </form>
              ) : canSaveGroup ? (
                <Button
                  ref={(button) => {
                    namingButtonRef.current = button;
                    if (savedPresetLabelRef.current !== null) {
                      focusIfLost(button);
                    }
                  }}
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start"
                  onClick={() => setNaming({ kind: "add" })}
                >
                  <IconPlus />
                  {t("sqlDashboard.saveAsGroup")}
                </Button>
              ) : (
                <>
                  <Button
                    ref={namingButtonRef}
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start"
                    onClick={() => {
                      if (!selectedPreset) return;
                      setGroupName(selectedPreset.label);
                      setNaming({
                        kind: "rename",
                        label: selectedPreset.label,
                      });
                    }}
                  >
                    <IconPencil />
                    {t("sqlDashboard.renameGroup")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start text-destructive hover:text-destructive"
                    onClick={deleteGroup}
                  >
                    <IconTrash />
                    {t("sqlDashboard.deleteGroup")}
                  </Button>
                </>
              )}
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}

interface FilterControlProps {
  filter: DashboardFilter;
  vars: Record<string, string>;
  hasParam: (key: string) => boolean;
  setValue: (updates: Record<string, string>) => void;
  onEditPreset?: (edit: FilterPresetEdit) => boolean;
  shared: boolean;
  disabled: boolean;
  onCloseAutoFocus: (event: Event) => void;
}

function FilterControl({
  filter,
  vars,
  hasParam,
  setValue,
  onEditPreset,
  shared,
  disabled,
  onCloseAutoFocus,
}: FilterControlProps) {
  const t = useT();
  const [selectOpen, setSelectOpen] = useState(false);
  useEffect(() => {
    if (disabled) setSelectOpen(false);
  }, [disabled]);
  if (filter.type === "date-range") {
    const startKey = `${filter.id}Start`;
    const endKey = `${filter.id}End`;
    return (
      <DateRangeInput
        disabled={disabled}
        onCloseAutoFocus={onCloseAutoFocus}
        label={filter.label}
        startDate={vars[startKey] || ""}
        endDate={vars[endKey] || ""}
        onStartChange={(v) => setValue({ [startKey]: v })}
        onEndChange={(v) => setValue({ [endKey]: v })}
      />
    );
  }

  if (filter.type === "date") {
    return (
      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground font-medium">
          {filter.label}
        </label>
        <DatePicker
          disabled={disabled}
          onCloseAutoFocus={onCloseAutoFocus}
          value={vars[filter.id] || ""}
          onChange={(v) => setValue({ [filter.id]: v })}
        />
      </div>
    );
  }

  if (filter.type === "select") {
    const current =
      vars[filter.id] || resolveDefault(filter.default, filter.type);
    const supportsCustomRange = isDateRangePresetFilter(filter);
    const startKey = filter.id + "Start";
    const endKey = filter.id + "End";
    const selectControl = (
      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground font-medium">
          {filter.label}
        </label>
        <Select
          disabled={disabled}
          open={selectOpen && !disabled}
          onOpenChange={(open) => setSelectOpen(open && !disabled)}
          value={current}
          onValueChange={(v) => {
            const bounds =
              supportsCustomRange && v === "custom"
                ? customRangeStartingBounds(filter, vars)
                : { start: "", end: "" };
            setValue({
              [filter.id]: v,
              ...(supportsCustomRange
                ? { [startKey]: bounds.start, [endKey]: bounds.end }
                : {}),
            });
          }}
        >
          <SelectTrigger
            size="sm"
            className="w-[140px] justify-start gap-2 text-xs"
          >
            <SelectValue className="min-w-0 flex-1 text-left" />
          </SelectTrigger>
          <SelectContent
            hidden={disabled}
            inert={disabled}
            onCloseAutoFocus={onCloseAutoFocus}
          >
            {filter.options?.map((opt) => (
              <SelectItem key={opt.value} value={opt.value} className="text-xs">
                {opt.label}
              </SelectItem>
            ))}
            {supportsCustomRange &&
              !filter.options?.some((option) => option.value === "custom") && (
                <SelectItem value="custom" className="text-xs">
                  {t("sqlDashboard.customRange")}
                </SelectItem>
              )}
          </SelectContent>
        </Select>
      </div>
    );
    if (supportsCustomRange && current === "custom") {
      return (
        <div className="flex min-w-0 flex-wrap items-end gap-3">
          {selectControl}
          <DateRangeInput
            disabled={disabled}
            onCloseAutoFocus={onCloseAutoFocus}
            label={t("sqlDashboard.customRange")}
            startDate={vars[startKey] || ""}
            endDate={vars[endKey] || ""}
            onStartChange={(v) => setValue({ [startKey]: v })}
            onEndChange={(v) => setValue({ [endKey]: v })}
            className="shrink-0"
          />
        </div>
      );
    }
    return selectControl;
  }

  if (filter.type === "multi-select") {
    return (
      <MultiSelectFilter
        filter={filter}
        value={vars[filter.id] || ""}
        setValue={setValue}
        onEditPreset={onEditPreset}
        shared={shared}
        disabled={disabled}
        onCloseAutoFocus={onCloseAutoFocus}
      />
    );
  }

  if (filter.type === "toggle") {
    const active = hasParam(filter.id) && !!vars[filter.id];
    return (
      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground font-medium">
          {filter.label}
        </label>
        <Button
          disabled={disabled}
          variant={active ? "default" : "outline"}
          size="sm"
          className="text-xs"
          onClick={() => setValue({ [filter.id]: active ? "" : "true" })}
        >
          {active ? t("sqlDashboard.on") : t("sqlDashboard.off")}
        </Button>
      </div>
    );
  }

  if (filter.type === "toggle-date") {
    const active = hasParam(filter.id);
    const current = active ? vars[filter.id] || "" : "";
    return (
      <div className="flex items-end gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground font-medium">
            {filter.label}
          </label>
          <Button
            disabled={disabled}
            variant={active ? "default" : "outline"}
            size="sm"
            className="text-xs"
            onClick={() =>
              setValue({
                [filter.id]: active
                  ? ""
                  : resolveDefault(filter.default, filter.type),
              })
            }
          >
            {active ? t("sqlDashboard.on") : t("sqlDashboard.off")}
          </Button>
        </div>
        {active && (
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground font-medium">
              {t("sqlDashboard.since")}
            </label>
            <DatePicker
              disabled={disabled}
              onCloseAutoFocus={onCloseAutoFocus}
              value={current}
              onChange={(v) => setValue({ [filter.id]: v })}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs text-muted-foreground font-medium">
        {filter.label}
      </label>
      <Input
        disabled={disabled}
        size="sm"
        value={vars[filter.id] || ""}
        onChange={(e) => setValue({ [filter.id]: e.target.value })}
        className="w-[160px] text-xs"
      />
    </div>
  );
}
