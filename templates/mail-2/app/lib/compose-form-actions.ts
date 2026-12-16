/**
 * Compose footer action-pane behaviour.
 *
 * The compose footer is one action pane: the submit button, Send later, Remind
 * me and Save draft share it, and the pane width decides how much of a
 * reminder's date copy fits. The submit button also advertises two keyboard
 * routes on replies: plain send, and send-and-mark-done.
 *
 * These are the pure decisions (which tooltip, which suffix, which clearance);
 * the component only measures and renders them.
 */

export interface ComposeKeycapTooltip {
  label: string;
  keycaps: readonly string[];
  secondary?: { label: string; keycaps: readonly string[] };
}

/**
 * The submit button's hover tooltip.
 *
 * On a reply the pane offers two routes: `Send` with ⌘/enter, and
 * `Send + Mark Done` with ⌘/shift/enter. When send-and-done is switched on,
 * ⌘/enter itself sends and marks done, so there is only one row and its label
 * carries the `+ Mark Done` suffix. New messages and forwards have one row.
 */
export function composeSubmitTooltip({
  sendLabel,
  markDoneLabel,
  isReply,
  sendAndDone,
}: {
  sendLabel: string;
  markDoneLabel: string;
  isReply: boolean;
  sendAndDone: boolean;
}): ComposeKeycapTooltip {
  const sendAndMarkDone = `${sendLabel} + ${markDoneLabel}`;
  if (!isReply) {
    return { label: sendLabel, keycaps: ["⌘", "enter"] };
  }
  if (sendAndDone) {
    return { label: sendAndMarkDone, keycaps: ["⌘", "enter"] };
  }
  return {
    label: sendLabel,
    keycaps: ["⌘", "enter"],
    secondary: { label: sendAndMarkDone, keycaps: ["⌘", "shift", "enter"] },
  };
}

/**
 * The modifier state of the keystroke or press that asked for a send. A plain
 * press of the Send button carries none of them.
 */
export interface ComposeSendModifiers {
  metaKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
}

/**
 * Whether this send also marks the thread done.
 *
 * The decision belongs to the route that started the send, not to the button,
 * so one value answers for three callers: the `+ Mark Done` adornment on the
 * Submit button, a press of that button (no modifiers), and the keyboard
 * routes. On a reply, command or control with shift always marks the thread
 * done, and the send-and-done setting makes every other route mark it done
 * too, which is what earns the button its adornment. A new message is never
 * sent-and-done.
 *
 * `canMarkDone` is the host's capability: with no send-and-mark-done handler
 * there is nothing to call, so the decision stays false instead of promising
 * something the form cannot do.
 */
export function composeSendMarksDone({
  isReply,
  sendAndDone,
  canMarkDone,
  modifiers,
}: {
  isReply: boolean;
  sendAndDone: boolean;
  canMarkDone: boolean;
  modifiers?: ComposeSendModifiers;
}): boolean {
  if (!isReply || !canMarkDone) return false;
  const commandShift = Boolean(
    modifiers && (modifiers.metaKey || modifiers.ctrlKey) && modifiers.shiftKey,
  );
  return commandShift || sendAndDone;
}

/** Remind-me hover tooltip: the label plus its shortcut. */
export const COMPOSE_REMIND_KEYCAPS: readonly string[] = ["⌘", "shift", "H"];

/**
 * Width gates for the reminder's "if no reply" suffix, measured on the action
 * pane. Narrow panes drop the suffix, mid panes show an ellipsis, and only a
 * wide pane has room for the words.
 */
export const COMPOSE_REMIND_SUFFIX_NARROW_WIDTH = 480;
export const COMPOSE_REMIND_SUFFIX_WIDE_WIDTH = 600;

/** Below this viewport width the reminder tooltip spells out the date. */
export const COMPOSE_REMIND_CLEARANCE_COMPACT_WIDTH = 1150;

export type ComposeRemindSuffix = "none" | "ellipsis" | "if-no-reply";

/**
 * Which suffix follows the reminder's date on the Remind me button.
 *
 * `markDoneActive` is the send-and-mark-done state: the footer already carries the extra `+` label
 * there, so the reminder keeps the ellipsis rather than the words even on a wide pane.
 *
 * A pane that has not been laid out yet reports zero width, which falls under the 480 px threshold
 * like any other narrow width: no suffix. There is no "unmeasured" exemption, so a first frame
 * before layout shows the bare date rather than words that then have to be removed.
 */
export function composeRemindSuffix(
  actionPaneWidth: number,
  markDoneActive: boolean,
): ComposeRemindSuffix {
  if (actionPaneWidth < COMPOSE_REMIND_SUFFIX_NARROW_WIDTH) return "none";
  if (actionPaneWidth >= COMPOSE_REMIND_SUFFIX_WIDE_WIDTH) {
    return markDoneActive ? "ellipsis" : "if-no-reply";
  }
  return "ellipsis";
}

export const COMPOSE_SHARE_DRAFT_SUFFIX_NARROW_WIDTH = 480;

export function composeShareDraftSuffixVisible(
  actionPaneWidth: number,
): boolean {
  return actionPaneWidth >= COMPOSE_SHARE_DRAFT_SUFFIX_NARROW_WIDTH;
}

/**
 * Whether the reminder tooltip's clearance line spells out the reminder date
 * (plus "if no reply") instead of the default clearance line.
 * A compact window and the send-and-mark-done label both take the room.
 */
export function composeRemindClearanceShowsDate(
  viewportWidth: number,
  markDoneActive: boolean,
): boolean {
  return (
    viewportWidth < COMPOSE_REMIND_CLEARANCE_COMPACT_WIDTH || markDoneActive
  );
}
