import { useT } from "@agent-native/core/client/i18n";
import type { SharedRichEditorProps } from "@agent-native/toolkit/editor";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { preloadableLazy } from "@/components/calendars/preloadable-lazy";

import {
  calendarDescriptionHtml,
  calendarDescriptionText,
} from "./calendar-description-html";

import "./CalendarEventDescriptionField.css";

export const {
  Component: SharedRichEditor,
  preload: preloadEventDescriptionEditor,
} = preloadableLazy(() =>
  import("@agent-native/toolkit/editor").then(
    (module) => module.SharedRichEditor,
  ),
);

const descriptionFeatures = {
  tables: false,
  tasks: false,
  codeBlock: false,
  image: false,
  markdown: false,
};
const descriptionNodes = {
  heading: { levels: [1, 2, 3] as Array<1 | 2 | 3> },
  code: false as const,
  horizontalRule: false as const,
};
const readDescription: NonNullable<SharedRichEditorProps["getMarkdown"]> = (
  editor,
) => (editor.getText().trim() ? calendarDescriptionHtml(editor.getHTML()) : "");
const noToolbarItems: NonNullable<
  SharedRichEditorProps["buildBubbleItems"]
> = () => [];
const noSlashItems: NonNullable<SharedRichEditorProps["slashItems"]> = [];

export function EventDescriptionField({
  value,
  readOnly,
  deferUntilActivation = false,
  focusRequest = 0,
  onFocusRequestHandled,
  onChange,
}: {
  value: string;
  readOnly: boolean;
  deferUntilActivation?: boolean;
  focusRequest?: number;
  onFocusRequestHandled?: ((request: number) => void) | undefined;
  onChange: (value: string) => void;
}) {
  const t = useT();
  const html = useMemo(() => calendarDescriptionHtml(value), [value]);
  const preview = useMemo(() => calendarDescriptionText(value), [value]);
  const [editing, setEditing] = useState(!deferUntilActivation);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const focusEditorOnReady = useRef(false);
  const focusRequestPending = useRef<number | null>(null);
  const focusDescription = useCallback(() => {
    const pending = focusRequestPending.current;
    if (pending === null && !focusEditorOnReady.current) return;
    const input = wrapperRef.current?.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    );
    if (!input) return;
    input.focus();
    if (input.ownerDocument.activeElement !== input) return;
    focusEditorOnReady.current = false;
    focusRequestPending.current = null;
    if (pending !== null) onFocusRequestHandled?.(pending);
  }, [onFocusRequestHandled]);
  useEffect(() => {
    focusRequestPending.current = focusRequest > 0 ? focusRequest : null;
    if (focusRequest <= 0) return;
    setEditing(true);
    focusDescription();
  }, [focusRequest, focusDescription]);
  if (readOnly && !value) return null;
  const label = t("calendarStudio.description");
  return (
    <div
      ref={wrapperRef}
      className="calendar-dialog-field calendar-event-editor-description"
      onKeyDown={(keyEvent) => {
        if (keyEvent.nativeEvent.isComposing || keyEvent.keyCode === 229)
          return;
        if (keyEvent.key === "Escape" && keyEvent.target instanceof HTMLElement)
          keyEvent.target.blur();
      }}
    >
      {deferUntilActivation && !editing ? (
        <div
          aria-label={label}
          aria-readonly={readOnly || undefined}
          className="calendar-description-input calendar-description-preview"
          onClick={
            readOnly
              ? undefined
              : () => {
                  focusEditorOnReady.current = true;
                  setEditing(true);
                }
          }
          onKeyDown={(event) => {
            if (readOnly || (event.key !== "Enter" && event.key !== " "))
              return;
            event.preventDefault();
            focusEditorOnReady.current = true;
            setEditing(true);
          }}
          aria-multiline="true"
          role="textbox"
          tabIndex={0}
        >
          {preview || (
            <div
              className="calendar-description-placeholder"
              aria-hidden="true"
            >
              {label}
            </div>
          )}
        </div>
      ) : (
        <Suspense
          fallback={
            <div
              className="calendar-description-editor"
              aria-label={label}
              aria-busy="true"
            />
          }
        >
          <SharedRichEditor
            value={html}
            onChange={onChange}
            editable={!readOnly}
            getMarkdown={readDescription}
            parseValue={false}
            normalizeValue={calendarDescriptionHtml}
            features={descriptionFeatures}
            starterKit={descriptionNodes}
            dragHandle={false}
            slashItems={noSlashItems}
            buildBubbleItems={noToolbarItems}
            ariaLabel={label}
            placeholder={label}
            className="calendar-description-editor"
            editorClassName="calendar-description-input"
            onEditorReady={focusDescription}
            unstyled
          />
        </Suspense>
      )}
    </div>
  );
}
