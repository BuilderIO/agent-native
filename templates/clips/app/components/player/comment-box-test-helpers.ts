import type { Editor } from "@tiptap/core";
import { act } from "react";

export type CommentBoxElement = HTMLElement & { editor: Editor };

export function findCommentBox(
  label: string,
  scope: ParentNode = document.body,
): CommentBoxElement | null {
  return scope.querySelector<CommentBoxElement>(
    `[role="textbox"][aria-label="${label}"]`,
  );
}

export function commentBox(
  label: string,
  scope: ParentNode = document.body,
): CommentBoxElement {
  const box = findCommentBox(label, scope);
  if (!box) throw new Error(`No comment box labelled ${label}`);
  return box;
}

export function typeInBox(box: CommentBoxElement, text: string) {
  act(() => {
    const { view } = box.editor;
    for (const char of text) {
      const { from, to } = view.state.selection;
      const handled = view.someProp("handleTextInput", (handle) =>
        handle(view, from, to, char, () => view.state.tr.insertText(char)),
      );
      if (!handled) view.dispatch(view.state.tr.insertText(char));
    }
  });
}

export function setBoxText(box: CommentBoxElement, text: string) {
  const { editor } = box;
  editor.commands.selectAll();
  if (text) editor.view.dispatch(editor.state.tr.insertText(text));
  else editor.commands.deleteSelection();
}

export function replaceBoxText(box: CommentBoxElement, text: string) {
  act(() => setBoxText(box, text));
}

export function pressInBox(
  box: CommentBoxElement,
  key: string,
  init: KeyboardEventInit = {},
): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  act(() => {
    box.dispatchEvent(event);
  });
  return event;
}

export async function mentionInBox(
  box: CommentBoxElement,
  query: string,
  name: string,
) {
  pressInBox(box, "@");
  typeInBox(box, query);
  const option = Array.from(
    document.querySelectorAll<HTMLElement>('[role="option"]'),
  ).find((item) => item.textContent.includes(name));
  if (!option) throw new Error(`No mention option for ${name}`);
  await act(async () => option.click());
}

export function boxSendButton(
  box: CommentBoxElement,
): HTMLButtonElement | null {
  return (
    box
      .closest("form")
      ?.querySelector<HTMLButtonElement>('button[type="submit"]') ?? null
  );
}

export function boxText(box: CommentBoxElement | null): string {
  return box?.textContent ?? "";
}

export function sendButton(
  label: string,
  scope: ParentNode = document.body,
): HTMLButtonElement | null {
  return (
    Array.from(
      scope.querySelectorAll<HTMLButtonElement>('button[type="submit"]'),
    ).find((button) => button.textContent.trim() === label) ?? null
  );
}
