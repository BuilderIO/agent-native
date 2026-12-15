import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createHoverPeek } from "./pill-hover-peek";

describe("createHoverPeek", () => {
  let setExpanded: ReturnType<typeof vi.fn<(expanded: boolean) => void>>;

  beforeEach(() => {
    vi.useFakeTimers();
    setExpanded = vi.fn<(expanded: boolean) => void>();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function peek() {
    return createHoverPeek({
      openDelayMs: 150,
      closeDelayMs: 300,
      setExpanded,
    });
  }

  it("reveals the transcript once the pointer rests on the pill", () => {
    const controller = peek();
    controller.hover(true);
    vi.advanceTimersByTime(149);
    expect(setExpanded).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(setExpanded).toHaveBeenCalledWith(true);
    expect(controller.state()).toBe("peeking");
  });

  it("ignores a pointer that only passes over the pill", () => {
    const controller = peek();
    controller.hover(true);
    vi.advanceTimersByTime(100);
    controller.hover(false);
    vi.advanceTimersByTime(1_000);
    expect(setExpanded).not.toHaveBeenCalled();
    expect(controller.state()).toBe("closed");
  });

  it("hides the peeked transcript after the pointer leaves", () => {
    const controller = peek();
    controller.hover(true);
    vi.advanceTimersByTime(150);
    controller.hover(false);
    vi.advanceTimersByTime(299);
    expect(setExpanded).toHaveBeenLastCalledWith(true);
    vi.advanceTimersByTime(1);
    expect(setExpanded).toHaveBeenLastCalledWith(false);
    expect(controller.state()).toBe("closed");
  });

  it("keeps the transcript open when the pointer comes back within the grace period", () => {
    const controller = peek();
    controller.hover(true);
    vi.advanceTimersByTime(150);
    controller.hover(false);
    vi.advanceTimersByTime(200);
    controller.hover(true);
    vi.advanceTimersByTime(1_000);
    expect(setExpanded).toHaveBeenCalledTimes(1);
    expect(controller.state()).toBe("peeking");
  });

  it("keeps a transcript the user interacted with open after the pointer leaves", () => {
    const controller = peek();
    controller.hover(true);
    vi.advanceTimersByTime(150);
    controller.interact();
    controller.hover(false);
    vi.advanceTimersByTime(1_000);
    expect(setExpanded).toHaveBeenLastCalledWith(true);
    expect(controller.state()).toBe("pinned");
  });

  it("pins on toggle and collapses on a second toggle without re-peeking under the pointer", () => {
    const controller = peek();
    controller.hover(true);
    controller.toggle();
    expect(setExpanded).toHaveBeenLastCalledWith(true);
    expect(controller.state()).toBe("pinned");
    vi.advanceTimersByTime(1_000);
    controller.toggle();
    expect(setExpanded).toHaveBeenLastCalledWith(false);
    vi.advanceTimersByTime(1_000);
    expect(controller.state()).toBe("closed");
    controller.hover(false);
    controller.hover(true);
    vi.advanceTimersByTime(150);
    expect(controller.state()).toBe("peeking");
  });

  it("collapses a peek on toggle", () => {
    const controller = peek();
    controller.hover(true);
    vi.advanceTimersByTime(150);
    controller.toggle();
    expect(setExpanded).toHaveBeenLastCalledWith(false);
    expect(controller.state()).toBe("closed");
  });

  it("counts as just peeked until the settle time passes", () => {
    const controller = createHoverPeek({
      openDelayMs: 150,
      closeDelayMs: 300,
      settleMs: 800,
      setExpanded,
    });
    expect(controller.justPeeked()).toBe(false);
    controller.hover(true);
    vi.advanceTimersByTime(150);
    expect(controller.justPeeked()).toBe(true);
    vi.advanceTimersByTime(799);
    expect(controller.justPeeked()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(controller.justPeeked()).toBe(false);
  });

  it("does not count a pill the user opened, or one that closed again, as just peeked", () => {
    const controller = createHoverPeek({
      openDelayMs: 150,
      closeDelayMs: 300,
      settleMs: 800,
      setExpanded,
    });
    controller.toggle();
    expect(controller.justPeeked()).toBe(false);
    controller.toggle();
    controller.hover(false);
    controller.hover(true);
    vi.advanceTimersByTime(150);
    expect(controller.justPeeked()).toBe(true);
    controller.toggle();
    expect(controller.justPeeked()).toBe(false);
  });

  it("does not peek while disabled and closes a peek when disabled", () => {
    const controller = peek();
    controller.hover(true);
    vi.advanceTimersByTime(150);
    controller.setEnabled(false);
    expect(setExpanded).toHaveBeenLastCalledWith(false);
    controller.hover(false);
    controller.hover(true);
    vi.advanceTimersByTime(1_000);
    expect(setExpanded).toHaveBeenCalledTimes(2);
    controller.setEnabled(true);
    vi.advanceTimersByTime(150);
    expect(controller.state()).toBe("peeking");
  });

  it("leaves a pinned transcript open when disabled", () => {
    const controller = peek();
    controller.pin();
    controller.setEnabled(false);
    expect(setExpanded).toHaveBeenCalledTimes(1);
    expect(controller.state()).toBe("pinned");
  });

  it("forgets a pin when the owner collapses the pill, without re-peeking under the pointer", () => {
    const controller = peek();
    controller.pin();
    controller.hover(true);
    controller.reset();
    vi.advanceTimersByTime(1_000);
    expect(setExpanded).toHaveBeenCalledTimes(1);
    expect(controller.state()).toBe("closed");
    controller.toggle();
    expect(setExpanded).toHaveBeenLastCalledWith(true);
  });

  it("drops pending timers on dispose", () => {
    const controller = peek();
    controller.hover(true);
    controller.dispose();
    vi.advanceTimersByTime(1_000);
    expect(setExpanded).not.toHaveBeenCalled();
  });

  describe("with a re-arm delay", () => {
    function rearmingPeek() {
      return createHoverPeek({
        openDelayMs: 150,
        closeDelayMs: 300,
        rearmDelayMs: 700,
        setExpanded,
      });
    }

    it("does not reopen when the pointer wobbles off a just-collapsed pill and back", () => {
      const controller = rearmingPeek();
      controller.hover(true);
      controller.toggle();
      controller.toggle();
      expect(setExpanded).toHaveBeenLastCalledWith(false);
      controller.hover(false);
      vi.advanceTimersByTime(350);
      controller.hover(true);
      vi.advanceTimersByTime(2_000);
      expect(controller.state()).toBe("closed");
      expect(setExpanded).toHaveBeenCalledTimes(2);
    });

    it("peeks again once the pointer has stayed away for the re-arm delay", () => {
      const controller = rearmingPeek();
      controller.hover(true);
      controller.toggle();
      controller.toggle();
      controller.hover(false);
      vi.advanceTimersByTime(700);
      controller.hover(true);
      vi.advanceTimersByTime(150);
      expect(controller.state()).toBe("peeking");
    });

    it("cancels a pending peek when the pointer presses a closed pill to drag it", () => {
      const controller = rearmingPeek();
      controller.hover(true);
      vi.advanceTimersByTime(100);
      controller.interact();
      vi.advanceTimersByTime(2_000);
      expect(setExpanded).not.toHaveBeenCalled();
      expect(controller.state()).toBe("closed");
    });

    it("keeps a dragged pill closed while the pointer rides along on it", () => {
      const controller = rearmingPeek();
      controller.interact();
      vi.advanceTimersByTime(80);
      controller.hover(true);
      vi.advanceTimersByTime(5_000);
      expect(setExpanded).not.toHaveBeenCalled();
      controller.hover(false);
      vi.advanceTimersByTime(700);
      controller.hover(true);
      vi.advanceTimersByTime(150);
      expect(controller.state()).toBe("peeking");
    });

    it("lets a press the cursor poll never saw lapse", () => {
      const controller = rearmingPeek();
      controller.interact();
      vi.advanceTimersByTime(700);
      controller.hover(true);
      vi.advanceTimersByTime(150);
      expect(controller.state()).toBe("peeking");
    });

    it("holds a collapse the cursor poll has not caught up with", () => {
      const controller = rearmingPeek();
      controller.toggle();
      controller.toggle();
      vi.advanceTimersByTime(80);
      controller.hover(true);
      vi.advanceTimersByTime(2_000);
      expect(controller.state()).toBe("closed");
      expect(setExpanded).toHaveBeenCalledTimes(2);
    });

    it("forgets the pointer when a hidden pill comes back", () => {
      const controller = rearmingPeek();
      controller.hover(true);
      controller.hover(false);
      controller.reset();
      vi.advanceTimersByTime(60_000);
      controller.hover(true);
      vi.advanceTimersByTime(150);
      expect(controller.state()).toBe("peeking");
    });

    it("drops a collapse's hold when the pill is hidden and quickly shown again", () => {
      const controller = rearmingPeek();
      controller.hover(true);
      controller.toggle();
      controller.toggle();
      controller.hover(false);
      controller.reset();
      vi.advanceTimersByTime(100);
      controller.hover(true);
      vi.advanceTimersByTime(150);
      expect(controller.state()).toBe("peeking");
    });

    it("still opens a closed pill on a click after the press", () => {
      const controller = rearmingPeek();
      controller.hover(true);
      controller.interact();
      controller.toggle();
      expect(setExpanded).toHaveBeenLastCalledWith(true);
      expect(controller.state()).toBe("pinned");
    });
  });
});
