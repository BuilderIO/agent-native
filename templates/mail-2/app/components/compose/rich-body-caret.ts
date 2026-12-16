import type { SharedRichEditorProps } from "@agent-native/toolkit/editor";

type BodyEditor = Parameters<
  NonNullable<SharedRichEditorProps["onEditorReady"]>
>[0];

/**
 * One line per text block, so a list item is one line rather than one per
 * wrapping node; caret offsets are measured the same way.
 */
export function richBodyText(editor: BodyEditor) {
  const { doc } = editor.state;
  return doc.textBetween(0, doc.content.size, "\n", "\n");
}

/** Plain-text offsets stay compatible with snippet and emoji query ranges. */
export function richBodyCaret(editor: BodyEditor) {
  const offsetAt = (position: number) =>
    editor.state.doc.textBetween(0, position, "\n", "\n").length;
  const positionAt = (offset: number) => {
    const target = Math.max(0, Math.min(offset, richBodyText(editor).length));
    let best = 1;
    let found = false;
    // Visit blocks rather than every character in a potentially long reply.
    editor.state.doc.descendants((node, position) => {
      if (found) return false;
      if (!node.isTextblock) return true;
      const start = position + 1;
      const current = offsetAt(start);
      if (current <= target) {
        best = start + Math.min(target - current, node.content.size);
        found = target <= current + node.content.size;
      }
      return false;
    });
    return best;
  };
  return {
    get value() {
      return richBodyText(editor);
    },
    get selectionStart() {
      return offsetAt(editor.state.selection.from);
    },
    get selectionEnd() {
      return offsetAt(editor.state.selection.to);
    },
    // Synchronous, unlike the editor's focus command, so a key pressed right
    // after a field hands over focus lands in the body.
    focus() {
      editor.view.focus();
    },
    setSelectionRange(start: number, end: number) {
      editor.commands.setTextSelection({
        from: positionAt(start),
        to: positionAt(end),
      });
    },
    replace(start: number, end: number, text: string) {
      const from = positionAt(start);
      const to = positionAt(end);
      if (!text.includes("\n")) {
        editor.view.dispatch(editor.state.tr.insertText(text, from, to));
      } else {
        editor.commands.insertContentAt(
          { from, to },
          text
            .split("\n")
            .flatMap((line, index) => [
              ...(index ? [{ type: "hardBreak" }] : []),
              ...(line ? [{ type: "text", text: line }] : []),
            ]),
        );
      }
      this.setSelectionRange(start + text.length, start + text.length);
    },
    /** Apply the smallest text delta so marks outside the change survive. */
    setValue(value: string) {
      const previous = this.value;
      if (previous === value) return;
      let start = 0;
      while (
        start < previous.length &&
        start < value.length &&
        previous[start] === value[start]
      )
        start++;
      let end = previous.length;
      let nextEnd = value.length;
      while (
        end > start &&
        nextEnd > start &&
        previous[end - 1] === value[nextEnd - 1]
      ) {
        end--;
        nextEnd--;
      }
      this.replace(start, end, value.slice(start, nextEnd));
    },
    snapshot() {
      return { body: this.value, bodyHtml: editor.getHTML() };
    },
  };
}

export type RichBodyCaret = ReturnType<typeof richBodyCaret>;
