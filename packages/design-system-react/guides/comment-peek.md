# Preview a review thread on focus or hover

Place the preview over its pin. Keep it open while the pin has focus or the pointer is inside the marker. Connect the description with a unique ID.

```tsx
import {
  CommentPeek,
  CommentPeekAuthor,
  CommentPeekBody,
  CommentPeekHeader,
  CommentPeekTime,
} from "@agent-native/design-system-react/comment-peek";
import {
  CommentPin,
  CommentPinCount,
} from "@agent-native/design-system-react/comment-pin";
import { useId, useState } from "react";

export function ReviewMarker({ openThread }: { openThread: () => void }) {
  const id = useId();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [dismissed, dismiss] = useState(false);
  const open = (hover || focus) && !dismissed;
  return (
    <div
      style={{ position: "relative", display: "inline-block" }}
      onPointerEnter={() => {
        setHover(true);
        dismiss(false);
      }}
      onPointerLeave={() => setHover(false)}
    >
      <CommentPin
        aria-label="Open review thread"
        aria-describedby={id}
        peeking={open}
        onClick={openThread}
        onFocus={() => {
          setFocus(true);
          dismiss(false);
        }}
        onBlur={() => setFocus(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") dismiss(true);
        }}
      >
        <CommentPinCount>2</CommentPinCount>
      </CommentPin>
      <div style={{ position: "absolute", insetInlineStart: 0, bottom: 0 }}>
        <CommentPeek id={id} open={open}>
          <CommentPeekHeader>
            <CommentPeekAuthor>Mina</CommentPeekAuthor>
            <CommentPeekTime>4 minutes ago</CommentPeekTime>
          </CommentPeekHeader>
          <CommentPeekBody>
            Can we align the caption with the image?
          </CommentPeekBody>
        </CommentPeek>
      </div>
    </div>
  );
}
```

Tab to the pin and press Escape to hide the preview. Enter opens the thread through the host callback. Keep replies and other interactive controls in the full thread.
