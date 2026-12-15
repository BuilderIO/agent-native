import {
  CONTENT_FORM_BLOCK_TYPE,
  contentFormBlockRaw,
} from "@shared/content-form-block";
import { parseContentFormLink } from "@shared/content-forms";
import { Extension, type Editor } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import { Fragment, type Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { yUndoPluginKey } from "@tiptap/y-tiptap";

import { createContentBlockId } from "../extensions/registryBlocks";
import { findPastedLink } from "../source-link-paste";

export interface ContentFormPasteContext {
  canEdit: boolean;
  appOrigin: string;
  onFormPage: boolean;
}

export interface ContentFormPasteOptions {
  getContext: () => ContentFormPasteContext | null;
}

export function contentFormFromPaste(
  text: string,
  appOrigin: string,
): string | null {
  const link = text.trim();
  if (!link || /\s/.test(link) || !URL.canParse(link)) return null;
  if (new URL(link).origin !== appOrigin) return null;
  return parseContentFormLink(link);
}

function holdsOnlyText(paragraph: ProseMirrorNode, link: string): boolean {
  for (let index = 0; index < paragraph.childCount; index += 1) {
    if (!paragraph.child(index).isText) return false;
  }
  return paragraph.textContent.trim() === link.trim();
}

export function replaceLinkWithContentForm(
  editor: Editor,
  range: { from: number; to: number },
  token: string,
): boolean {
  const { state } = editor;
  const $from = state.doc.resolve(range.from);
  const paragraph = $from.parent;
  const depth = $from.depth;
  const container = $from.node(depth - 1);
  const index = $from.index(depth - 1);
  const blockId = createContentBlockId(CONTENT_FORM_BLOCK_TYPE);
  const block = state.schema.nodeFromJSON({
    type: "registryBlock",
    attrs: {
      blockType: CONTENT_FORM_BLOCK_TYPE,
      blockId,
      title: null,
      summary: null,
      __raw: contentFormBlockRaw(blockId, { link: token }),
    },
  });
  if (
    paragraph.type.name !== "paragraph" ||
    !holdsOnlyText(paragraph, state.doc.textBetween(range.from, range.to)) ||
    !container.canReplace(index, index + 1, Fragment.from(block))
  ) {
    return false;
  }
  yUndoPluginKey.getState(state)?.undoManager.stopCapturing();
  editor.view.dispatch(
    closeHistory(
      state.tr.replaceWith($from.before(depth), $from.after(depth), block),
    ),
  );
  return true;
}

export const ContentFormPaste = Extension.create<ContentFormPasteOptions>({
  name: "contentFormPaste",
  priority: 1000,
  addOptions() {
    return { getContext: () => null };
  },
  addProseMirrorPlugins() {
    const editor = this.editor;
    const options = this.options;
    return [
      new Plugin({
        key: new PluginKey("contentFormPaste"),
        props: {
          handlePaste(view, event) {
            const context = options.getContext();
            if (
              !context?.canEdit ||
              context.onFormPage ||
              !view.editable ||
              view.state.selection.$from.parent.type.spec.code
            ) {
              return false;
            }
            const clipboard = event.clipboardData;
            if (
              clipboard?.getData("text/html").includes("data-content-block")
            ) {
              return false;
            }
            const text = clipboard?.getData("text/plain").trim();
            if (!text) return false;
            const token = contentFormFromPaste(text, context.appOrigin);
            if (!token) return false;
            const from = view.state.selection.from;
            setTimeout(() => {
              if (editor.isDestroyed) return;
              const range = findPastedLink(
                editor.state,
                from,
                editor.state.selection.to,
                text,
              );
              if (range) replaceLinkWithContentForm(editor, range, token);
            }, 0);
            return false;
          },
        },
      }),
    ];
  },
});
