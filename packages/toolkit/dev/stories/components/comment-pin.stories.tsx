import type { Meta, StoryObj } from "@storybook/react-vite";

import { ReviewAuthorAvatar } from "../../../src/app/review/ReviewAuthorAvatar.js";
import {
  CommentPin,
  CommentPinAvatar,
  CommentPinCount,
} from "../../../src/ui/base-ui/comment-pin.js";
import guide from "./comment-pin.docs.md?raw";

const meta = {
  title: "Components/CommentPin",
  component: CommentPin,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
  args: { unread: true, selected: false, resolved: false },
  argTypes: {
    unread: { control: "boolean" },
    selected: { control: "boolean" },
    resolved: { control: "boolean" },
  },
} satisfies Meta<typeof CommentPin>;

export default meta;

type Story = StoryObj<typeof meta>;

function Authors({ names, count }: { names: string[]; count?: number }) {
  return (
    <>
      {names.map((name) => (
        <CommentPinAvatar key={name}>
          <ReviewAuthorAvatar name={name} size={24} decorative />
        </CommentPinAvatar>
      ))}
      {count ? <CommentPinCount>{count}</CommentPinCount> : null}
    </>
  );
}

/** One author. */
export const Playground: Story = {
  render: (args) => (
    <CommentPin {...args} aria-label="Comment by Ana">
      <Authors names={["Ana"]} />
    </CommentPin>
  ),
};

/** Several authors and a count. */
export const Thread: Story = {
  render: (args) => (
    <CommentPin {...args} aria-label="Comment by Vee, 3 messages">
      <Authors names={["Vee", "Shawn"]} count={3} />
    </CommentPin>
  ),
};

/** Unread, read, open and resolved side by side. */
export const States: Story = {
  render: () => (
    <div className="flex gap-6 p-3">
      <CommentPin unread aria-label="Unread">
        <Authors names={["Ana"]} />
      </CommentPin>
      <CommentPin aria-label="Read">
        <Authors names={["Ana"]} />
      </CommentPin>
      <CommentPin unread selected aria-label="Open unread">
        <Authors names={["Vee", "Shawn"]} count={3} />
      </CommentPin>
      <CommentPin selected aria-label="Open read">
        <Authors names={["Vee", "Shawn"]} count={3} />
      </CommentPin>
      <CommentPin resolved aria-label="Resolved">
        <Authors names={["Ana"]} />
      </CommentPin>
    </div>
  ),
};
