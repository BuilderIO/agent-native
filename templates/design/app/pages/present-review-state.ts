export interface PresentReviewState {
  commentsOpen: boolean;
  commentMode: boolean;
}

export function resolvePresentEscapeAction(
  state: PresentReviewState,
  reviewEmbed = false,
):
  | "close-comments"
  | "defer-to-comment-mode"
  | "stay-in-review-embed"
  | "exit-presentation" {
  if (state.commentsOpen) return "close-comments";
  if (state.commentMode) return "defer-to-comment-mode";
  if (reviewEmbed) return "stay-in-review-embed";
  return "exit-presentation";
}

export function shouldBlockPresentPageNavigation(
  state: PresentReviewState,
): boolean {
  return state.commentsOpen || state.commentMode;
}

/** Space belongs to a focused control, which it activates. */
export function isPresentControlKey(
  key: string,
  target: EventTarget | null,
): boolean {
  return (
    key === " " &&
    target instanceof Element &&
    target.closest("a[href], button, input, select, textarea") !== null
  );
}

/** The screen a links-bridge message from the preview points at, if any. */
export function resolvePresentLinkTarget(
  filenames: readonly string[],
  data: unknown,
): number | null {
  if (!data || typeof data !== "object") return null;
  const { type, screen } = data as { type?: unknown; screen?: unknown };
  if (type !== "prototype-navigate" || typeof screen !== "string") return null;
  const normalize = (path: string) =>
    path
      .replace(/^\.?\//, "")
      .replace(/\.html?$/i, "")
      .toLowerCase();
  const target = normalize(screen);
  const index = filenames.findIndex((name) => normalize(name) === target);
  return index < 0 ? null : index;
}

export const PRESENT_FORWARDED_KEY_MESSAGE = "agent-native:present-key";

export const PRESENT_KEY_FORWARDER_SCRIPT = `<script data-agent-native-present-keys>(function(){var keys={Escape:1,ArrowLeft:1,ArrowRight:1};document.addEventListener("keydown",function(e){if(e.defaultPrevented||!keys[e.key]||e.metaKey||e.ctrlKey||e.altKey)return;var t=e.target;if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;parent.postMessage({type:"${PRESENT_FORWARDED_KEY_MESSAGE}",key:e.key},"*");});})();</script>`;

export function readPresentForwardedKey(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const { type, key } = data as { type?: unknown; key?: unknown };
  if (type !== PRESENT_FORWARDED_KEY_MESSAGE) return null;
  return key === "Escape" || key === "ArrowLeft" || key === "ArrowRight"
    ? key
    : null;
}
