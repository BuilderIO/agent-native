import { useEffect, type RefObject } from "react";

export function pointState(ids: ReadonlySet<string> | undefined, id: string) {
  if (!ids?.size) return undefined;
  return ids.has(id) ? "highlighted" : "dimmed";
}

export function usePointScroll(
  scope: RefObject<HTMLElement | null>,
  viewId: string | undefined,
) {
  useEffect(() => {
    const surface = scope.current;
    if (!surface || !viewId) return;
    const scroll = () => {
      const target = surface.querySelector('[data-point="highlighted"]');
      if (!target) return false;
      target.scrollIntoView({ block: "nearest", inline: "nearest" });
      return true;
    };
    if (scroll()) return;
    const observer = new MutationObserver(() => {
      if (scroll()) observer.disconnect();
    });
    observer.observe(surface, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-point"],
    });
    return () => observer.disconnect();
  }, [scope, viewId]);
}

export function CustomViewChip({
  title,
  count,
  dismissLabel,
  onDismiss,
  save,
}: {
  title: string;
  count?: number;
  dismissLabel: string;
  onDismiss: () => void;
  save?: { label: string; onClick: () => void; disabled?: boolean } | undefined;
}) {
  return (
    <span className="house-custom-view-chip">
      <span>
        {title}
        {count === undefined ? "" : ` · ${count}`}
      </span>
      {save ? (
        <button type="button" onClick={save.onClick} disabled={save.disabled}>
          {save.label}
        </button>
      ) : null}
      <button type="button" onClick={onDismiss} aria-label={dismissLabel}>
        ×
      </button>
    </span>
  );
}
