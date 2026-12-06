import type { Meta, StoryObj } from "@storybook/react-vite";

import { ReviewAuthorAvatar } from "../../../src/app/review/ReviewAuthorAvatar.js";
import {
  CommentPeek,
  CommentPeekAuthor,
  CommentPeekAvatar,
  CommentPeekBody,
  CommentPeekHeader,
  CommentPeekTime,
} from "../../../src/ui/base-ui/comment-peek.js";
import {
  CommentPin,
  CommentPinAvatar,
} from "../../../src/ui/base-ui/comment-pin.js";

const meta = {
  title: "Components/CommentPeek",
  component: CommentPeek,
  parameters: { layout: "padded" },
  args: { open: true },
  argTypes: { open: { control: "boolean" } },
} satisfies Meta<typeof CommentPeek>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The first comment of a thread, placed beside its pin by the owner. */
export const Default: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 4, justifyItems: "start" }}>
      <CommentPin aria-label="Comment" aria-describedby="peek-story">
        <CommentPinAvatar>
          <ReviewAuthorAvatar name="Shawn McClelland" size={24} decorative />
        </CommentPinAvatar>
      </CommentPin>
      <CommentPeek {...args} id="peek-story">
        <CommentPeekHeader>
          <CommentPeekAvatar>
            <ReviewAuthorAvatar name="Shawn McClelland" size={24} decorative />
          </CommentPeekAvatar>
          <CommentPeekAuthor>Shawn McClelland</CommentPeekAuthor>
          <CommentPeekTime>4 min. ago</CommentPeekTime>
        </CommentPeekHeader>
        <CommentPeekBody>This is another comment</CommentPeekBody>
      </CommentPeek>
    </div>
  ),
};
