import * as React from "react";

import { Input } from "./input.js";

export interface LayerTreeValueProps {
  value: string;
  /** Names the field for assistive technology. */
  label: string;
  /** Receives the new value on Enter or blur; an unchanged or empty value is dropped. */
  onCommit: (value: string) => void;
  /** Tab order inside the row, from the row's action commands. */
  tabIndex?: number;
}

/**
 * A row's trailing value, always visible, that becomes a field on click. It
 * sits in the tree's action slot, so it shares the right edge with a row's
 * toggles.
 *
 * @import import { LayerTreeValue } from "@agent-native/toolkit/ui/base-ui/layer-tree-value";
 */
export function LayerTreeValue({
  value,
  label,
  onCommit,
  tabIndex,
}: LayerTreeValueProps) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const finished = React.useRef(false);
  const finish = (save: boolean) => {
    if (finished.current) return;
    finished.current = true;
    const next = draft?.trim() ?? "";
    setDraft(null);
    if (save && next && next !== value) onCommit(next);
  };
  if (draft === null) {
    return (
      <button
        type="button"
        className="layer-tree-value"
        data-persistent=""
        tabIndex={tabIndex}
        title={value}
        aria-label={label}
        onMouseDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          finished.current = false;
          setDraft(value);
        }}
      >
        {value}
      </button>
    );
  }
  return (
    <Input
      autoFocus
      size="sm"
      className="layer-tree-value"
      data-persistent=""
      aria-label={label}
      value={draft}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => finish(true)}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") finish(true);
        if (event.key === "Escape") finish(false);
      }}
    />
  );
}
