A CommentPin marks a comment on a canvas: overlapping author avatars and a reply count in a 28px capsule with a square bottom-start corner. An unread thread fills with the brand; a read or resolved one sits on the raised surface; the open thread draws a double ring.

Each avatar goes in a `CommentPinAvatar`, which rings it in the pin's fill so overlapping avatars separate.

```tsx
import {
  CommentPin,
  CommentPinAvatar,
  CommentPinCount,
} from "@agent-native/toolkit/ui/base-ui/comment-pin";

<CommentPin unread aria-label="Comment by Vee, 3 messages">
  <CommentPinAvatar>
    <Avatar />
  </CommentPinAvatar>
  <CommentPinCount>3</CommentPinCount>
</CommentPin>;
```
