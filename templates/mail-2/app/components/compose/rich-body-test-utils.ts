import { act } from "react";
import { expect, vi } from "vitest";

import type { RichBodyCaret } from "./rich-body-caret";
import { richBodyCaret } from "./rich-body-caret";

type BodyEditor = Parameters<typeof richBodyCaret>[0];

/** The compose body's editor, read from the element the editor mounts on. */
export function composeBodyEditor(host: ParentNode): BodyEditor {
  const editor = host.querySelector<HTMLElement & { editor?: BodyEditor }>(
    '[data-composer-field="body"]',
  )?.editor;
  if (!editor) throw new Error("Expected the compose body editor");
  return editor;
}

export function composeBodyElement(host: ParentNode): HTMLElement {
  const dom = host.querySelector<HTMLElement>('[data-composer-field="body"]');
  if (!dom) throw new Error("Expected the compose body field");
  return dom;
}

/** Plain-text view of the body, with the same offsets the composer uses. */
export function composeBody(host: ParentNode): RichBodyCaret {
  return richBodyCaret(composeBodyEditor(host));
}

export async function waitForComposeBody(host: ParentNode, text: string) {
  await act(async () => {
    await vi.waitFor(() => expect(composeBody(host).value).toBe(text));
  });
}

/** Types one character at a time at the caret, as keystrokes would. */
export async function typeInComposeBody(host: ParentNode, text: string) {
  const editor = composeBodyEditor(host);
  for (const character of text) {
    await act(async () => {
      editor.view.dispatch(editor.state.tr.insertText(character));
      await Promise.resolve();
    });
  }
}

/** Replaces the whole body as a paste would, then lets the change settle. */
export async function setComposeBody(host: ParentNode, text: string) {
  const body = composeBody(host);
  await act(async () => {
    body.setValue(text);
    body.setSelectionRange(text.length, text.length);
    await Promise.resolve();
  });
}

export function modKey(): { metaKey: true } | { ctrlKey: true } {
  return /Mac|iP(hone|[oa]d)/.test(navigator.platform)
    ? { metaKey: true }
    : { ctrlKey: true };
}
