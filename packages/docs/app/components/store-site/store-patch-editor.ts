import { EditorState } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  type DecorationSet,
} from "@codemirror/view";

function lineStyle(line: string) {
  if (
    line.startsWith("diff --git ") ||
    line.startsWith("--- ") ||
    line.startsWith("+++ ")
  )
    return "font-semibold bg-[var(--b-bg-raised)]";
  if (line.startsWith("@@"))
    return "bg-sky-500/10 text-[var(--b-text-secondary)]";
  if (line.startsWith("+")) return "bg-emerald-500/15";
  if (line.startsWith("-")) return "bg-rose-500/15";
  return "";
}

// Only inspect prefixes in the viewport, including for very long single-line changes.
function highlights(view: EditorView): DecorationSet {
  const { doc } = view.state;
  const { from, to } = view.viewport;
  const ranges = [];
  for (let at = from; at <= to; ) {
    const line = doc.lineAt(at);
    const style = lineStyle(
      doc.sliceString(line.from, Math.min(line.to, line.from + 11)),
    );
    if (style) ranges.push(Decoration.line({ class: style }).range(line.from));
    at = line.to + 1;
  }
  return Decoration.set(ranges);
}

const diff = ViewPlugin.define(
  (view) => ({
    decorations: highlights(view),
    update(update) {
      if (update.viewportChanged) this.decorations = highlights(update.view);
    },
  }),
  { decorations: (plugin) => plugin.decorations },
);

export function showPatch(parent: HTMLElement, doc: string, label: string) {
  const view = new EditorView({
    parent,
    doc,
    extensions: [
      EditorState.readOnly.of(true),
      EditorView.editable.of(false),
      ...(parent.clientWidth < 540 && doc.length < 256 * 1024
        ? [EditorView.lineWrapping]
        : []),
      EditorView.contentAttributes.of({
        tabindex: "0",
        "aria-label": label,
        "aria-readonly": "true",
      }),
      EditorView.theme({
        "&": { height: "100%", maxHeight: "60dvh", fontSize: "12px" },
        ".cm-scroller": {
          overflow: "auto",
          overscrollBehavior: "contain",
          fontFamily: "var(--font-mono, monospace)",
          lineHeight: "20px",
        },
        ".cm-line": { padding: "0 12px" },
        ".cm-content": { padding: "8px 0" },
      }),
      diff,
    ],
  });
  return () => view.destroy();
}
