import { useModsOn } from "@agent-native/toolkit/app/house/mods-provider";
import { useT } from "@agent-native/core/client/i18n";
import {
  MAX_CALENDAR_DISPLAY_TIME_ZONES,
  orderCalendarDisplayTimeZones,
} from "@shared/calendar-view-settings";
import type { CalendarDisplayTimeZone } from "@shared/calendar-view-settings";
import { IconCheck } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";

import {
  currentZoneId,
  zoneSearchTerms,
} from "@/components/calendar-time-zones";
import { useFormDialog } from "@/components/house/dialogs";
import { Button, Input } from "@/components/house/forms";
import { cachedDateTimeFormat, cachedNumberFormat } from "@/lib/cached-intl";
import { calendarPreferredLocale } from "@/lib/calendar-dates";

import {
  TimeZoneManagementMenu,
  type TimeZoneManagementMenuLabels,
  type TimeZoneOption,
} from "./TimeZoneManagementMenu";

export interface CalendarTimeZoneControlsProps {
  localTimeZoneId: string;
  accountTimeZoneId: string;
  displayTimeZones: CalendarDisplayTimeZone[];
  temporaryTimeZoneId: string | null;
  gridPickerOpen?: boolean;
  gridPickerIntent?: "replace" | "travel" | "add";
  gridPickerAnchorRef?: RefObject<HTMLElement | null>;
  onGridPickerOpenChange?: (open: boolean) => void;
  onDisplayTimeZonesChange: (timeZones: CalendarDisplayTimeZone[]) => void;
  onTemporaryTimeZoneChange: (timeZoneId: string | null) => void;
}

export function CalendarTimeZoneControls({
  localTimeZoneId,
  accountTimeZoneId,
  displayTimeZones,
  temporaryTimeZoneId,
  gridPickerOpen = false,
  gridPickerIntent = "replace",
  gridPickerAnchorRef,
  onGridPickerOpenChange,
  onDisplayTimeZonesChange,
  onTemporaryTimeZoneChange,
}: CalendarTimeZoneControlsProps) {
  const { Dialog, DialogContent, DialogHeader, DialogTitle } = useFormDialog();
  const t = useT();
  const modsOn = useModsOn();
  const [renameTimeZoneId, setRenameTimeZoneId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [hasOpenedTimeZonePicker, setHasOpenedTimeZonePicker] =
    useState(gridPickerOpen);
  const renameInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (renameTimeZoneId === null) return;

    const frame = requestAnimationFrame(() => {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    });
    return () => cancelAnimationFrame(frame);
  }, [renameTimeZoneId]);
  const savedZones = getDefaultedCalendarDisplayTimeZones(
    displayTimeZones,
    accountTimeZoneId,
  );
  const primaryZoneId =
    savedZones.find((zone) => zone.role === "primary")?.id ?? accountTimeZoneId;
  const appLocale = calendarPreferredLocale();
  const options = useMemo(
    () =>
      hasOpenedTimeZonePicker || gridPickerOpen
        ? createTimeZoneOptions(localTimeZoneId, displayTimeZones, appLocale)
        : [],
    [
      appLocale,
      displayTimeZones,
      gridPickerOpen,
      hasOpenedTimeZonePicker,
      localTimeZoneId,
    ],
  );
  const onTimeZonePickerOpenChange = (open: boolean) => {
    if (open) setHasOpenedTimeZonePicker(true);
  };
  const getReplacementOptions = (timeZoneId: string) => {
    const unavailableTimeZones = new Set([
      ...savedZones
        .filter((zone) => zone.id !== timeZoneId)
        .map((zone) => zone.id),
      ...(temporaryTimeZoneId ? [temporaryTimeZoneId] : []),
    ]);
    return options.filter(
      ({ id }) => id === timeZoneId || !unavailableTimeZones.has(id),
    );
  };
  const visibleZoneCount = new Set([
    ...savedZones.map(({ id }) => id),
    ...(temporaryTimeZoneId ? [temporaryTimeZoneId] : []),
  ]).size;
  const changeTemporaryTimeZone = (timeZoneId: string) => {
    onTemporaryTimeZoneChange(timeZoneId);
  };
  const labels: TimeZoneManagementMenuLabels = {
    changeTimeZone: t("calendarStudio.changeTimeZone"),
    rename: t("calendarStudio.timeZoneRename"),
    removeTimeZone: t("calendarStudio.removeTimeZoneFromList"),
    makePrimary: t("calendarStudio.makeTimeZonePrimary"),
    makeSecondary: t("calendarStudio.makeTimeZoneSecondary"),
    addAsPrimary: t("calendarStudio.addAsPrimaryTimeZone"),
    addAsSecondary: t("calendarStudio.addAsSecondaryTimeZone"),
    returnHome: t("calendarStudio.travelBackHome"),
    searchTimeZones: t("calendarStudio.searchTimeZones", {
      defaultValue: "Search time zones",
    }),
    noTimeZonesFound: t(/* i18n-key-ignore */ "calendarStudio.noTimeZonesFound", {
      defaultValue: "No time zones found",
    }),
  };
  const title = t("calendarStudio.settings.timeZones", {
    defaultValue: "Time zones",
  });
  const renameTitle = labels.rename;
  const saveLabel = t("calendarStudio.save", { defaultValue: "Save" });
  const cancelLabel = t("calendarStudio.cancel", { defaultValue: "Cancel" });
  const renameInputLabel = t(/* i18n-key-ignore */ "calendarStudio.timeZoneName", {
    defaultValue: "Time zone name",
  });

  const beginRename = (zone: CalendarDisplayTimeZone) => {
    setRenameTimeZoneId(zone.id);
    setRenameValue(zone.label ?? "");
  };

  const saveRename = () => {
    const label = renameValue.trim();
    if (!renameTimeZoneId) return;
    onDisplayTimeZonesChange(
      savedZones.map((zone) => {
        if (zone.id !== renameTimeZoneId) return zone;
        const { label: _previousLabel, ...rest } = zone;
        return label ? { ...rest, label } : rest;
      }),
    );
    setRenameTimeZoneId(null);
  };

  const makePrimary = (zoneId: string) => {
    onDisplayTimeZonesChange(makeCalendarTimeZonePrimary(savedZones, zoneId));
  };

  const makeSecondary = (zoneId: string) => {
    onDisplayTimeZonesChange(makeCalendarTimeZoneSecondary(savedZones, zoneId));
  };

  const addTimeZone = (zoneId: string, { primary }: { primary: boolean }) => {
    if (
      !savedZones.some(({ id }) => id === zoneId) &&
      savedZones.length >= MAX_CALENDAR_DISPLAY_TIME_ZONES
    ) {
      return;
    }
    onDisplayTimeZonesChange(
      addCalendarDisplayTimeZone(savedZones, zoneId, primary),
    );
    onTemporaryTimeZoneChange(null);
  };

  const removeTimeZone = (zoneId: string) => {
    onDisplayTimeZonesChange(
      removeCalendarDisplayTimeZone(savedZones, zoneId, accountTimeZoneId),
    );
  };
  const replaceSavedTimeZone = (zoneId: string, replacementZoneId: string) => {
    const nextZones = replaceCalendarDisplayTimeZone(
      savedZones,
      zoneId,
      replacementZoneId,
    );
    if (nextZones !== savedZones) onDisplayTimeZonesChange(nextZones);
  };

  const menuHandlers = {
    onChangeTimeZone: changeTemporaryTimeZone,
    onRename: (zoneId: string) => {
      const zone = savedZones.find((candidate) => candidate.id === zoneId);
      if (zone) beginRename(zone);
    },
    onMakePrimary: makePrimary,
    onMakeSecondary: makeSecondary,
    onAddTimeZone: addTimeZone,
    onRemove: removeTimeZone,
    onReturnHome: () => onTemporaryTimeZoneChange(null),
  };

  return (
    <>
      <section aria-label={title} className="calendar-list calendar-time-zones">
        <h2 className="calendar-list-heading">{title}</h2>
        {savedZones
          .filter((zone) => zone.id !== temporaryTimeZoneId)
          .map((zone) => (
            <div
              className="calendar-list-row"
              key={zone.role === "primary" ? "primary" : zone.id}
            >
              <TimeZoneManagementMenu
                state={{
                  zoneId: zone.id,
                  kind: "saved",
                  role: zone.role,
                  visibleZoneCount: savedZones.length,
                  canRemoveLastZone: modsOn && zone.id !== accountTimeZoneId,
                  isDefaultZone:
                    zone.id === accountTimeZoneId && zone.role === "primary",
                }}
                options={
                  gridPickerOpen &&
                  (gridPickerIntent === "travel" ||
                    gridPickerIntent === "add") &&
                  zone.id === primaryZoneId
                    ? getReplacementOptions(zone.id).filter(
                        ({ id }) => id !== zone.id,
                      )
                    : getReplacementOptions(zone.id)
                }
                labels={labels}
                openPickerOnClick
                openPickerFromGrid={gridPickerOpen && zone.id === primaryZoneId}
                pickerGroupedOptions={
                  gridPickerOpen && zone.id === primaryZoneId
                }
                {...(gridPickerAnchorRef !== undefined
                  ? { gridPickerAnchorRef }
                  : {})}
                {...(zone.id === primaryZoneId &&
                onGridPickerOpenChange !== undefined
                  ? { onGridPickerOpenChange }
                  : {})}
                trigger={
                  <button
                    aria-label={`${title}: ${zoneLabel(zone.id, zone.label)}`}
                    className="calendar-list-name calendar-time-zone-trigger"
                    type="button"
                  >
                    {zoneLabel(zone.id, zone.label)}
                  </button>
                }
                {...menuHandlers}
                onPickerOpenChange={onTimeZonePickerOpenChange}
                onChangeTimeZone={(selectedZoneId) => {
                  if (!gridPickerOpen || zone.id !== primaryZoneId) {
                    replaceSavedTimeZone(zone.id, selectedZoneId);
                  } else if (gridPickerIntent === "travel") {
                    changeTemporaryTimeZone(selectedZoneId);
                  } else if (gridPickerIntent === "add") {
                    addTimeZone(selectedZoneId, { primary: false });
                  } else {
                    replaceSavedTimeZone(zone.id, selectedZoneId);
                  }
                }}
              />
              {zone.role === "primary" ? (
                <IconCheck
                  aria-label={t("calendarStudio.primaryTimeZone")}
                  className="text-muted-foreground"
                  size={15}
                />
              ) : null}
            </div>
          ))}
        {temporaryTimeZoneId ? (
          <div
            className="calendar-list-row"
            key={`temporary:${temporaryTimeZoneId}`}
          >
            <TimeZoneManagementMenu
              state={{
                zoneId: temporaryTimeZoneId,
                kind: "temporary",
                visibleZoneCount,
                canAddZone:
                  savedZones.some(({ id }) => id === temporaryTimeZoneId) ||
                  savedZones.length < MAX_CALENDAR_DISPLAY_TIME_ZONES,
              }}
              options={options}
              labels={labels}
              openPickerOnClick
              openPickerFromGrid={
                gridPickerOpen && temporaryTimeZoneId === primaryZoneId
              }
              {...(gridPickerAnchorRef !== undefined
                ? { gridPickerAnchorRef }
                : {})}
              {...(temporaryTimeZoneId === primaryZoneId &&
              onGridPickerOpenChange !== undefined
                ? { onGridPickerOpenChange }
                : {})}
              trigger={
                <button
                  aria-label={`${title}: ${zoneLabel(temporaryTimeZoneId)}`}
                  className="calendar-list-name calendar-time-zone-trigger"
                  type="button"
                >
                  {zoneLabel(temporaryTimeZoneId)}
                </button>
              }
              {...menuHandlers}
              onPickerOpenChange={onTimeZonePickerOpenChange}
            />
          </div>
        ) : null}
      </section>
      <Dialog
        open={renameTimeZoneId !== null}
        onOpenChange={(open) => {
          if (!open) setRenameTimeZoneId(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{renameTitle}</DialogTitle>
          </DialogHeader>
          <Input
            aria-label={renameInputLabel}
            maxLength={80}
            onChange={(event) => setRenameValue(event.currentTarget.value)}
            placeholder={renameTimeZoneId ? zoneLabel(renameTimeZoneId) : ""}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || event.keyCode === 229)
                return;
              if (event.key === "Enter") saveRename();
            }}
            ref={renameInputRef}
            value={renameValue}
          />
          <div className="flex justify-end gap-2">
            <Button
              onClick={() => setRenameTimeZoneId(null)}
              type="button"
              variant="outline"
            >
              {cancelLabel}
            </Button>
            <Button onClick={saveRename} type="button">
              {saveLabel}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function getCalendarGridTimeZones(
  displayTimeZones: CalendarDisplayTimeZone[],
  defaultTimeZoneId: string,
  temporaryTimeZoneId: string | null,
): Array<{ id: string; role: "primary" | "secondary" }> {
  const savedZones = getDefaultedCalendarDisplayTimeZones(
    displayTimeZones,
    defaultTimeZoneId,
  );
  if (!temporaryTimeZoneId) {
    return savedZones.map(({ id, role }) => ({ id, role }));
  }
  return [
    ...savedZones
      .filter(({ id }) => id !== temporaryTimeZoneId)
      .map(({ id }) => ({ id, role: "secondary" as const })),
    { id: temporaryTimeZoneId, role: "primary" },
  ];
}

export function getDefaultedCalendarDisplayTimeZones(
  displayTimeZones: CalendarDisplayTimeZone[],
  defaultTimeZoneId: string,
): CalendarDisplayTimeZone[] {
  if (displayTimeZones.some(({ role }) => role === "primary")) {
    return orderCalendarDisplayTimeZones(displayTimeZones);
  }
  const defaultZone = displayTimeZones.find(
    ({ id }) => id === defaultTimeZoneId,
  );
  return orderCalendarDisplayTimeZones([
    ...displayTimeZones.filter(({ id }) => id !== defaultTimeZoneId),
    defaultZone
      ? { ...defaultZone, role: "primary" }
      : { id: defaultTimeZoneId, role: "primary" },
  ]);
}

export function makeCalendarTimeZonePrimary(
  timeZones: CalendarDisplayTimeZone[],
  timeZoneId: string,
): CalendarDisplayTimeZone[] {
  const selected = timeZones.find(({ id }) => id === timeZoneId);
  if (!selected) return timeZones;
  return [
    ...timeZones
      .filter(({ id }) => id !== timeZoneId)
      .map((zone) => ({ ...zone, role: "secondary" as const })),
    { ...selected, role: "primary" as const },
  ].slice(-MAX_CALENDAR_DISPLAY_TIME_ZONES);
}

export function makeCalendarTimeZoneSecondary(
  timeZones: CalendarDisplayTimeZone[],
  timeZoneId: string,
): CalendarDisplayTimeZone[] {
  const selected = timeZones.find(({ id }) => id === timeZoneId);
  if (!selected || selected.role !== "primary" || timeZones.length < 2) {
    return timeZones;
  }
  const secondaries = timeZones.filter(({ id }) => id !== timeZoneId);
  const promoted = secondaries[secondaries.length - 1];
  if (!promoted) return timeZones;
  return [
    ...secondaries
      .slice(0, -1)
      .map((zone) => ({ ...zone, role: "secondary" as const })),
    { ...selected, role: "secondary" },
    { ...promoted, role: "primary" },
  ];
}

export function addCalendarDisplayTimeZone(
  timeZones: CalendarDisplayTimeZone[],
  timeZoneId: string,
  primary: boolean,
): CalendarDisplayTimeZone[] {
  const existing = timeZones.find(({ id }) => id === timeZoneId);
  if (!existing && timeZones.length >= MAX_CALENDAR_DISPLAY_TIME_ZONES) {
    return timeZones;
  }
  if (primary) {
    return existing
      ? makeCalendarTimeZonePrimary(timeZones, timeZoneId)
      : [
          ...timeZones.map((zone) => ({
            ...zone,
            role: "secondary" as const,
          })),
          { id: timeZoneId, role: "primary" },
        ];
  }
  if (!existing) {
    return timeZones.length === 0
      ? [{ id: timeZoneId, role: "primary" }]
      : [{ id: timeZoneId, role: "secondary" }, ...timeZones];
  }
  return timeZones;
}

export function removeCalendarDisplayTimeZone(
  timeZones: CalendarDisplayTimeZone[],
  timeZoneId: string,
  fallbackTimeZoneId: string,
): CalendarDisplayTimeZone[] {
  const remaining = timeZones.filter(({ id }) => id !== timeZoneId);
  if (remaining.length === 0) {
    return [{ id: fallbackTimeZoneId, role: "primary" }];
  }
  const primary = remaining.find(({ role }) => role === "primary");
  return primary
    ? orderCalendarDisplayTimeZones(remaining)
    : makeCalendarTimeZonePrimary(
        remaining,
        remaining[remaining.length - 1]!.id,
      );
}

export function replaceCalendarDisplayTimeZone(
  timeZones: CalendarDisplayTimeZone[],
  timeZoneId: string,
  replacementTimeZoneId: string,
): CalendarDisplayTimeZone[] {
  if (
    !timeZones.some(({ id }) => id === timeZoneId) ||
    timeZones.some(({ id }) => id === replacementTimeZoneId)
  ) {
    return timeZones;
  }

  return timeZones.map((zone) =>
    zone.id === timeZoneId
      ? { id: replacementTimeZoneId, role: zone.role }
      : zone,
  );
}

export type SystemZoneChangeDecision =
  | { kind: "unchanged" }
  | { kind: "record" }
  | {
      kind: "prompt";
      previousTimeZoneId: string;
      currentTimeZoneId: string;
    };

export function getSystemZoneChangeDecision(
  lastObservedSystemTimeZoneId: string | null,
  currentSystemTimeZoneId: string,
  primaryTimeZoneId: string,
  shouldConfirm: boolean,
): SystemZoneChangeDecision {
  if (!lastObservedSystemTimeZoneId) return { kind: "record" };
  if (lastObservedSystemTimeZoneId === currentSystemTimeZoneId) {
    return { kind: "unchanged" };
  }
  if (!shouldConfirm || primaryTimeZoneId === currentSystemTimeZoneId) {
    return { kind: "record" };
  }
  return {
    kind: "prompt",
    previousTimeZoneId: lastObservedSystemTimeZoneId,
    currentTimeZoneId: currentSystemTimeZoneId,
  };
}

export function applySystemTimeZoneChange(
  displayTimeZones: CalendarDisplayTimeZone[],
  defaultTimeZoneId: string,
  currentSystemTimeZoneId: string,
): CalendarDisplayTimeZone[] {
  const savedZones = getDefaultedCalendarDisplayTimeZones(
    displayTimeZones,
    defaultTimeZoneId,
  );
  if (savedZones.some(({ id }) => id === currentSystemTimeZoneId)) {
    return makeCalendarTimeZonePrimary(savedZones, currentSystemTimeZoneId);
  }
  if (savedZones.length < MAX_CALENDAR_DISPLAY_TIME_ZONES) {
    return addCalendarDisplayTimeZone(
      savedZones,
      currentSystemTimeZoneId,
      true,
    );
  }
  return [
    ...savedZones
      .filter(({ role }) => role !== "primary")
      .map((zone) => ({ ...zone, role: "secondary" as const })),
    { id: currentSystemTimeZoneId, role: "primary" },
  ];
}

export function createTimeZoneOptions(
  localTimeZoneId: string,
  displayTimeZones: CalendarDisplayTimeZone[],
  locale?: string,
): TimeZoneOption[] {
  const ids = getTimeZoneOptionIds(localTimeZoneId, displayTimeZones);
  const preferredIds = [
    ...displayTimeZones.map(({ id }) => id),
    localTimeZoneId,
    "UTC",
  ];
  const preferredOrder = new Map(
    [...new Set(preferredIds)].map((id, index) => [id, index]),
  );

  return [...ids]
    .map((id) => createTimeZoneOption(id, locale))
    .sort((left, right) => {
      const leftOrder = preferredOrder.get(left.id);
      const rightOrder = preferredOrder.get(right.id);
      if (leftOrder !== undefined || rightOrder !== undefined) {
        if (leftOrder === undefined) return 1;
        if (rightOrder === undefined) return -1;
        if (leftOrder !== rightOrder) return leftOrder - rightOrder;
      }
      return (
        (left.offsetMinutes ?? 0) - (right.offsetMinutes ?? 0) ||
        left.label.localeCompare(right.label)
      );
    });
}

export function getTimeZoneOptionIds(
  localTimeZoneId: string,
  displayTimeZones: CalendarDisplayTimeZone[],
): Set<string> {
  const intl = Intl as typeof Intl & {
    supportedValuesOf?: (key: "timeZone") => string[];
  };
  return new Set([
    localTimeZoneId,
    "UTC",
    ...(intl.supportedValuesOf?.("timeZone") ?? []).map(currentZoneId),
    ...displayTimeZones.map(({ id }) => id),
  ]);
}

let timeZoneOptionCacheHour = -1;
const timeZoneOptionCache = new Map<string, TimeZoneOption>();

function createTimeZoneOption(id: string, locale?: string): TimeZoneOption {
  const now = new Date();
  const hourBucket = Math.floor(now.getTime() / 3_600_000);
  if (hourBucket !== timeZoneOptionCacheHour) {
    timeZoneOptionCache.clear();
    timeZoneOptionCacheHour = hourBucket;
  }
  const cacheKey = `${locale ?? ""}::${id}`;
  const cached = timeZoneOptionCache.get(cacheKey);
  if (cached) return cached;

  const year = now.getUTCFullYear();
  const winter = new Date(Date.UTC(year, 0, 15));
  const summer = new Date(Date.UTC(year, 6, 15));
  const zoneNameFormatter = cachedDateTimeFormat(locale, {
    timeZone: id,
    timeZoneName: "long",
  });
  const offsetFormatter = cachedDateTimeFormat(locale, {
    timeZone: id,
    timeZoneName: "longOffset",
  });
  const canonicalOffsetFormatter = cachedDateTimeFormat("en-US", {
    timeZone: id,
    timeZoneName: "longOffset",
  });
  const abbreviationFormatter = cachedDateTimeFormat(locale, {
    timeZone: id,
    timeZoneName: "short",
  });
  const timeZoneName = (formatter: Intl.DateTimeFormat, date: Date) =>
    formatter.formatToParts(date).find((part) => part.type === "timeZoneName")
      ?.value;
  const longOffset = timeZoneName(offsetFormatter, now) ?? id;
  const canonicalLongOffset =
    timeZoneName(canonicalOffsetFormatter, now) ?? longOffset;
  const longName = timeZoneName(zoneNameFormatter, now);
  const city = id.split("/").pop()?.replace(/_/g, " ") ?? id;
  const title =
    !longName || longName === longOffset ? id.replace(/_/g, " ") : longName;
  const label = `${title} – ${city}`;
  const minusSign =
    cachedNumberFormat(locale)
      .formatToParts(-1)
      .find((part) => part.type === "minusSign")?.value ?? "-";
  const offsetLabel = longOffset.replace(/-/g, minusSign);
  const abbreviations = [now, winter, summer]
    .map((date) => timeZoneName(abbreviationFormatter, date))
    .filter((name): name is string => !!name && !/^gmt[+-]/i.test(name));
  const offsetSearchTerms = getOffsetSearchTerms(canonicalLongOffset);
  const offsetMinutes = getOffsetMinutes(canonicalLongOffset);
  const option: TimeZoneOption = {
    id,
    label,
    offsetLabel,
    offsetMinutes,
    searchTerms: [
      id,
      title,
      city,
      label,
      longOffset,
      ...zoneSearchTerms(id),
      ...abbreviations,
      ...offsetSearchTerms,
    ],
  };
  timeZoneOptionCache.set(cacheKey, option);
  return option;
}

function getOffsetSearchTerms(offset: string): string[] {
  const match = /^GMT([+-])(\d{2}):(\d{2})$/i.exec(offset);
  if (!match) return [offset];

  const [, sign, paddedHours, minutes] = match;
  const hours = String(Number(paddedHours));
  const shortOffset = `${sign}${hours}${minutes === "00" ? "" : `:${minutes}`}`;
  return [
    `${sign}${hours}`,
    shortOffset,
    `${sign}${paddedHours}:${minutes}`,
    `${hours}:${minutes}`,
  ];
}

function getOffsetMinutes(offset: string): number {
  const match = /^GMT([+-])(\d{2}):(\d{2})$/i.exec(offset);
  if (!match) return 0;

  const [, sign, hours, minutes] = match;
  const absoluteMinutes = Number(hours) * 60 + Number(minutes);
  return sign === "-" ? -absoluteMinutes : absoluteMinutes;
}

export function zoneLabel(timeZoneId: string, customLabel?: string): string {
  if (customLabel) return customLabel;
  const offset = cachedDateTimeFormat(calendarPreferredLocale(), {
    timeZone: timeZoneId,
    timeZoneName: "shortOffset",
  })
    .formatToParts(new Date())
    .find((part) => part.type === "timeZoneName")?.value;
  const city =
    timeZoneId === "UTC" || timeZoneId === "Etc/UTC"
      ? "UTC"
      : (timeZoneId.split("/").pop()?.replace(/_/g, " ") ?? timeZoneId);
  return offset ? `${offset} ${city}` : city;
}
