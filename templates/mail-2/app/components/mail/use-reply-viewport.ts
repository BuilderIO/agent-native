import { useEffect, type RefObject } from "react";

const bottomSpace = 28;
const manualScrollTolerance = 8;

export function useReplyViewport(slotRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const slot = slotRef.current;
    const region =
      slot?.closest<HTMLElement>(".mail-thread-pane[data-phone-bars]") ??
      slot?.closest<HTMLElement>(".mail-thread-content-region");
    if (!slot || !region) return;
    let currentForm: HTMLElement | null = null;
    let detach = () => {};
    const attach = () => {
      const form = slot.querySelector<HTMLElement>(".mail-compose-root");
      if (form === currentForm) return;
      detach();
      currentForm = form;
      detach = form ? observeReplyForm(region, form) : () => {};
    };
    // The reply region initially renders a deferred composer placeholder.
    const observer = new MutationObserver(attach);
    observer.observe(slot, { childList: true, subtree: true });
    attach();
    return () => {
      observer.disconnect();
      detach();
    };
  }, [slotRef]);
}

function observeReplyForm(region: HTMLElement, form: HTMLElement) {
  let frame = 0;
  let opening = form.dataset.passiveOpen !== "true";
  let lastAutoScroll = region.scrollTop;
  let inputPending = false;

  const reposition = () => {
    frame = 0;
    const isOpening = opening;
    opening = false;
    const focused = form.contains(document.activeElement);
    const manuallyScrolled =
      Math.abs(region.scrollTop - lastAutoScroll) > manualScrollTolerance;
    if (!isOpening && (!focused || (manuallyScrolled && !inputPending))) return;
    inputPending = false;
    const regionBounds = region.getBoundingClientRect();
    const visual = window.visualViewport;
    const top = Math.max(regionBounds.top, visual?.offsetTop ?? 0);
    const bottom = Math.min(
      regionBounds.bottom,
      visual ? visual.offsetTop + visual.height : window.innerHeight,
    );
    const viewport = { top, bottom, height: Math.max(0, bottom - top) };
    const bounds = form.getBoundingClientRect();
    const available = viewport.height - bottomSpace;
    let delta = 0;
    if (bounds.height <= available) {
      if (
        bounds.top < viewport.top ||
        bounds.bottom + bottomSpace > viewport.bottom
      ) {
        const top = isOpening
          ? Math.min(
              viewport.top + viewport.height / 2,
              viewport.bottom - bounds.height - bottomSpace,
            )
          : Math.max(
              viewport.top,
              viewport.bottom - bounds.height - bottomSpace,
            );
        delta = bounds.top - top;
      }
    } else if (focused) {
      const selection = document.getSelection();
      const active = document.activeElement;
      const target =
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement
          ? active.getBoundingClientRect()
          : selection?.rangeCount && form.contains(selection.anchorNode)
            ? selection.getRangeAt(0).getBoundingClientRect()
            : null;
      if (target && target.height > 0) {
        if (target.bottom + bottomSpace > viewport.bottom)
          delta = target.bottom + bottomSpace - viewport.bottom;
        else if (target.top < viewport.top) delta = target.top - viewport.top;
      }
    }
    if (delta) region.scrollTop += delta;
    lastAutoScroll = region.scrollTop;
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(reposition);
  };
  const onInput = () => {
    inputPending = true;
    schedule();
  };
  // Focus and editor setup can finish after the slot's mount effect.
  schedule();
  const observer =
    typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
  observer?.observe(form);
  observer?.observe(region);
  window.visualViewport?.addEventListener("resize", onInput);
  window.visualViewport?.addEventListener("scroll", onInput);
  form.addEventListener("input", onInput);
  form.addEventListener("focusin", onInput);
  return () => {
    cancelAnimationFrame(frame);
    observer?.disconnect();
    window.visualViewport?.removeEventListener("resize", onInput);
    window.visualViewport?.removeEventListener("scroll", onInput);
    form.removeEventListener("input", onInput);
    form.removeEventListener("focusin", onInput);
  };
}
