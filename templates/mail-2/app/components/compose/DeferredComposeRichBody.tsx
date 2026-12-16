import { useEffect, useRef, useState, type ComponentProps } from "react";

import type { ComposeRichBody } from "./ComposeRichBody";
import { richBodyCaret } from "./rich-body-caret";

type Body = typeof ComposeRichBody;
type BodyProps = ComponentProps<Body>;
let loadedBody: Body | undefined;
let loadingBody: Promise<Body> | undefined;

export function preloadComposeRichBody() {
  return (loadingBody ??= import("./ComposeRichBody")
    .then(({ ComposeRichBody }) => (loadedBody = ComposeRichBody))
    .catch((error: unknown) => {
      loadingBody = undefined;
      throw error;
    }));
}

function ProgressiveComposeBody(props: BodyProps) {
  const [RichBody, setRichBody] = useState<Body | undefined>(() => loadedBody);
  const [loadFailed, setLoadFailed] = useState<{ error: unknown } | null>(null);
  const selection = useRef<{ start: number; end: number } | null>(null);

  useEffect(() => {
    if (RichBody) return;
    let active = true;
    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        void preloadComposeRichBody().then(
          (Body) => {
            if (active) setRichBody(() => Body);
          },
          (error: unknown) => {
            if (active) setLoadFailed({ error });
          },
        );
      });
    });
    return () => {
      active = false;
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
    };
  }, [RichBody]);

  if (loadFailed) throw loadFailed.error;
  if (RichBody)
    return (
      <RichBody
        {...props}
        onReady={(editor) => {
          const typedSelection = selection.current;
          selection.current = null;
          props.onReady?.(editor);
          if (typedSelection)
            requestAnimationFrame(() => {
              if (editor.isDestroyed) return;
              editor.view.focus();
              richBodyCaret(editor).setSelectionRange(
                typedSelection.start,
                typedSelection.end,
              );
            });
        }}
      />
    );
  function rememberSelection(field: HTMLTextAreaElement) {
    selection.current = {
      start: field.selectionStart,
      end: field.selectionEnd,
    };
  }
  // A plain-text edit would discard the saved markup before the editor loads.
  return (
    <div className="mail-compose-rich-body">
      <textarea
        className="mail-compose-editor w-full resize-none bg-transparent"
        data-composer-field="body"
        aria-label={props.label}
        aria-busy={props.value.bodyHtml ? true : undefined}
        readOnly={Boolean(props.value.bodyHtml)}
        disabled={props.disabled}
        placeholder={props.placeholder}
        value={props.value.body}
        onChange={(event) =>
          props.onChange({ body: event.currentTarget.value })
        }
        onFocus={(event) => rememberSelection(event.currentTarget)}
        onSelect={(event) => rememberSelection(event.currentTarget)}
        onBlur={(event) => {
          if (event.relatedTarget) selection.current = null;
        }}
      />
    </div>
  );
}

export function DeferredComposeRichBody(props: BodyProps) {
  return <ProgressiveComposeBody {...props} />;
}
