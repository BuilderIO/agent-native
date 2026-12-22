import type { Meta, StoryObj } from "@storybook/react-vite";

import { ReviewAuthorAvatar } from "../../../src/app/review/ReviewAuthorAvatar.js";
import {
  CommentPeek,
  CommentPeekAuthor,
  CommentPeekAvatar,
  CommentPeekAvatars,
  CommentPeekBody,
  CommentPeekHeader,
  CommentPeekMeta,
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

const AUTHORS = ["Shawn McClelland", "Tiana Rego"];

/** On hover the pin's own frame grows up and to the right into the card. */
export const Default: Story = {
  render: (args) => (
    <div style={{ position: "relative", paddingBlockStart: 120 }}>
      <CommentPin aria-label="Comment" aria-describedby="peek-story">
        {AUTHORS.map((name) => (
          <CommentPinAvatar key={name}>
            <ReviewAuthorAvatar name={name} size={24} decorative />
          </CommentPinAvatar>
        ))}
      </CommentPin>
      <div style={{ position: "absolute", left: 0, bottom: 0 }}>
        <CommentPeek
          {...args}
          id="peek-story"
          pinSize={{ width: 48, height: 28 }}
        >
          <CommentPeekAvatars>
            {AUTHORS.map((name) => (
              <CommentPeekAvatar key={name}>
                <ReviewAuthorAvatar name={name} size={24} decorative />
              </CommentPeekAvatar>
            ))}
          </CommentPeekAvatars>
          <CommentPeekHeader>
            <CommentPeekAuthor>Shawn McClelland</CommentPeekAuthor>
            <CommentPeekTime>4 min. ago</CommentPeekTime>
          </CommentPeekHeader>
          <CommentPeekBody>This is another comment</CommentPeekBody>
          <CommentPeekMeta>1 reply</CommentPeekMeta>
        </CommentPeek>
      </div>
    </div>
  ),
};
