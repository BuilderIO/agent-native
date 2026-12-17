type Ref<T> = { current: T };
type Popover = { eventId: string; anchor: HTMLElement };
type CloseReason = "outside" | "switch" | "escape";

type Dependencies = {
  popover: Ref<Popover | null>;
  editable: Ref<boolean>;
  commitTitle: (eventId: string) => Promise<string | null | undefined>;
  beforeClose: Ref<(reason?: CloseReason) => Promise<boolean>>;
  setPopover: (value: null) => void;
  clearEditor: () => void;
  clearSelection: () => void;
  focusDetails: () => void;
};

export function createEventPopoverController(deps: Dependencies) {
  return {
    async close(preserveSelection: boolean | "replace" = false) {
      const current = deps.popover.current;
      if (!current) return true;
      if ((await deps.commitTitle(current.eventId)) === null) return false;
      if (
        deps.editable.current &&
        !(await deps.beforeClose.current(
          preserveSelection ? "switch" : undefined,
        ))
      )
        return false;
      if (deps.popover.current?.eventId !== current.eventId) return false;
      if (preserveSelection === "replace") return true;
      deps.popover.current = null;
      deps.editable.current = false;
      deps.setPopover(null);
      deps.clearEditor();
      if (!preserveSelection) deps.clearSelection();
      return true;
    },
    closeForDelete() {
      const save = deps.editable.current ? deps.beforeClose.current : undefined;
      deps.popover.current = null;
      deps.editable.current = false;
      deps.setPopover(null);
      deps.clearEditor();
      return save;
    },
    async returnToDetails() {
      const current = deps.popover.current;
      if (!current || !deps.editable.current) return false;
      if (!(await deps.beforeClose.current())) return false;
      if (deps.popover.current !== current) return false;
      deps.editable.current = false;
      deps.clearEditor();
      deps.focusDetails();
      return true;
    },
  };
}
