import type { Autocomplete as BaseAutocomplete } from "@base-ui/react/autocomplete";
import * as React from "react";

type HighlightEvent = BaseAutocomplete.Root.HighlightEventDetails;

interface HighlightRow {
  item: unknown;
  highlighted: boolean;
  restore: () => void;
}

export const AutocompleteHighlightContext = React.createContext<{
  hover: boolean;
  register: (row: HighlightRow) => () => void;
} | null>(null);

type HighlightProps<Item> = Pick<
  BaseAutocomplete.Root.Props<Item>,
  | "defaultValue"
  | "disabled"
  | "highlightItemOnHover"
  | "onItemHighlighted"
  | "onOpenChange"
  | "onValueChange"
  | "open"
  | "value"
> & {
  getItemId: ((item: Item) => string | number) | undefined;
  observeMountedRows: boolean;
};

function defaultItemId(item: unknown) {
  if (typeof item === "object" && item !== null) {
    if (
      "id" in item &&
      (typeof item.id === "string" || typeof item.id === "number")
    ) {
      return item.id;
    }
    if (
      "value" in item &&
      (typeof item.value === "string" || typeof item.value === "number")
    ) {
      return item.value;
    }
  }
  return item;
}

export function useAutocompleteHighlight<Item>(props: HighlightProps<Item>) {
  const rows = React.useRef(new Set<HighlightRow>());
  const deliberate = React.useRef<{ id: unknown; query: unknown } | null>(null);
  const revision = React.useRef(0);
  const repairing = React.useRef<number | null>(null);
  const observe = React.useRef<(() => void) | null>(null);
  const observationPending = React.useRef(false);
  const uncontrolledValue = React.useRef(props.defaultValue);
  const [hoverRepair, setHoverRepair] = React.useState<(() => void) | null>(
    null,
  );
  const refresh = React.useCallback(() => {
    if (!deliberate.current || observationPending.current) return;
    observationPending.current = true;
    queueMicrotask(() => {
      observationPending.current = false;
      observe.current?.();
    });
  }, []);
  const register = React.useCallback(
    (row: HighlightRow) => {
      rows.current.add(row);
      refresh();
      return () => {
        rows.current.delete(row);
        refresh();
      };
    },
    [refresh],
  );
  const hover = props.highlightItemOnHover !== false;
  const context = React.useMemo(() => ({ hover, register }), [hover, register]);
  const itemId = props.getItemId ?? defaultItemId;
  const getQuery = () => props.value ?? uncontrolledValue.current;

  const reset = React.useCallback(() => {
    deliberate.current = null;
    revision.current++;
  }, []);
  React.useLayoutEffect(() => {
    if (
      props.open === false ||
      props.disabled ||
      (deliberate.current &&
        !Object.is(
          deliberate.current.query,
          props.value ?? uncontrolledValue.current,
        ))
    )
      reset();
  }, [props.open, props.disabled, props.value, reset]);
  React.useLayoutEffect(() => reset, [reset]);
  React.useLayoutEffect(() => {
    if (!hoverRepair) return;
    let current = true;
    queueMicrotask(() => {
      if (!current) return;
      hoverRepair();
      setHoverRepair((repair) => (repair === hoverRepair ? null : repair));
    });
    return () => {
      current = false;
    };
  }, [hoverRepair]);

  function findRow(id: unknown) {
    let match: HighlightRow | undefined;
    for (const row of rows.current) {
      if (!Object.is(itemId(row.item as Item), id)) continue;
      if (match) return undefined;
      match = row;
    }
    return match;
  }

  function repairHighlight(id: unknown, onFailure?: () => void) {
    if (!findRow(id)) return false;
    const requestedRevision = revision.current;
    repairing.current = requestedRevision;
    const restore = () => {
      if (revision.current !== requestedRevision) return;
      repairing.current = null;
      const row = findRow(id);
      if (row?.highlighted) return;
      row?.restore();
      if (revision.current !== requestedRevision) return;
      reset();
      onFailure?.();
    };
    if (hover) queueMicrotask(restore);
    else setHoverRepair(() => restore);
    return true;
  }

  React.useLayoutEffect(() => {
    if (!props.observeMountedRows) return;
    observe.current = () => {
      const preferred = deliberate.current;
      if (!preferred || repairing.current === revision.current) return;
      if (!Object.is(preferred.query, getQuery())) return;
      const match = findRow(preferred.id);
      if (!match) {
        reset();
        return;
      }
      if (!match.highlighted) repairHighlight(preferred.id);
    };
    return () => {
      observe.current = null;
    };
  });

  function onItemHighlighted(item: Item | undefined, details: HighlightEvent) {
    revision.current++;
    let preferred = deliberate.current;
    if (
      props.disabled ||
      props.open === false ||
      !Object.is(preferred?.query, getQuery())
    ) {
      preferred = null;
      deliberate.current = null;
    }

    if (details.reason !== "none") {
      deliberate.current =
        item === undefined || props.disabled || props.open === false
          ? null
          : { id: itemId(item), query: getQuery() };
    } else if (
      preferred &&
      (item === undefined || !Object.is(preferred.id, itemId(item)))
    ) {
      if (
        repairHighlight(preferred.id, () =>
          props.onItemHighlighted?.(item, details),
        )
      ) {
        return;
      }
      deliberate.current = null;
    }
    props.onItemHighlighted?.(item, details);
  }

  const onOpenChange: NonNullable<HighlightProps<Item>["onOpenChange"]> = (
    open,
    details,
  ) => {
    props.onOpenChange?.(open, details);
    if (!open && !details.isCanceled && props.open === undefined) {
      reset();
    }
  };
  const onValueChange: NonNullable<HighlightProps<Item>["onValueChange"]> = (
    value,
    details,
  ) => {
    props.onValueChange?.(value, details);
    if (
      !details.isCanceled &&
      (props.value === undefined || details.reason === "item-press")
    ) {
      uncontrolledValue.current = value;
      reset();
    }
  };

  return {
    context,
    hoverEnabled: hoverRepair ? true : props.highlightItemOnHover,
    onItemHighlighted,
    onOpenChange,
    onValueChange,
  };
}
