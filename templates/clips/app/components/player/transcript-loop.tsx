import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useState, type RefObject } from "react";

import { Button } from "@/components/ui/button";

import type { TranscriptSegment } from "./transcript-panel";
import type { VideoPlayerHandle } from "./video-player";

type Passage = Pick<TranscriptSegment, "startMs" | "endMs">;

// Display rows can contain several separately timed words or phrases.
export function selectedPassage(
  root: HTMLElement,
  segments: TranscriptSegment[],
  range: Range,
): Passage | null {
  if (!root.contains(range.commonAncestorContainer) || !range.toString().trim())
    return null;
  let passage: Passage | null = null;
  for (const row of root.querySelectorAll<HTMLElement>(
    "[data-passage-start]",
  )) {
    if (!range.intersectsNode(row)) continue;
    const before = document.createRange();
    before.selectNodeContents(row);
    const offset = (node: Node, index: number, fallback: number) => {
      if (!row.contains(node)) return fallback;
      before.setEnd(node, index);
      return before.toString().length;
    };
    const from = offset(range.startContainer, range.startOffset, 0);
    const to = offset(
      range.endContainer,
      range.endOffset,
      row.textContent.length,
    );
    let pos = 0;
    for (const segment of segments) {
      if (segment.startMs < Number(row.dataset.passageStart)) continue;
      if (pos >= to) break;
      const end = pos + segment.text.length;
      if (
        end > from &&
        segment.text.slice(Math.max(0, from - pos), to - pos).trim()
      ) {
        if (passage) passage.endMs = segment.endMs;
        else passage = { startMs: segment.startMs, endMs: segment.endMs };
      }
      pos = end + 1;
    }
  }
  return passage && passage.endMs > passage.startMs ? passage : null;
}

export function TranscriptLoop({
  root,
  segments,
  player,
}: {
  root: RefObject<HTMLDivElement | null>;
  segments: TranscriptSegment[];
  player: RefObject<VideoPlayerHandle | null>;
}) {
  const t = useT();
  const [selection, setSelection] = useState<Passage | null>(null);
  const [loop, setLoop] = useState<Passage | null>(null);
  useEffect(() => {
    const update = () => {
      const selected = window.getSelection();
      setSelection(
        root.current && selected?.rangeCount
          ? selectedPassage(root.current, segments, selected.getRangeAt(0))
          : null,
      );
    };
    update();
    document.addEventListener("selectionchange", update);
    return () => document.removeEventListener("selectionchange", update);
  }, [root, segments]);
  useEffect(() => {
    const handle = player.current;
    if (!loop || !handle) return;
    let frame = 0;
    const stop = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setLoop(null);
    };
    const repeat = () => {
      if (handle.video?.seeking) return;
      handle.seek(loop.startMs);
      void Promise.resolve(handle.play()).catch(() => setLoop(null));
    };
    const tick = () => {
      if (handle.getCurrentOriginalMs() >= loop.endMs) repeat();
      frame = requestAnimationFrame(tick);
    };
    window.addEventListener("keydown", stop, true);
    handle.video?.addEventListener("ended", repeat);
    repeat();
    frame = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("keydown", stop, true);
      handle.video?.removeEventListener("ended", repeat);
      cancelAnimationFrame(frame);
    };
  }, [loop, player]);
  if (!selection && !loop) return null;
  return (
    <Button
      size="sm"
      variant={loop ? "secondary" : "ghost"}
      aria-pressed={!!loop}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => setLoop(loop ? null : selection)}
    >
      {t(loop ? "chapterList.stopLoop" : "chapterList.loopSelection")}
    </Button>
  );
}
