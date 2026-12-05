import type { Meta, StoryObj } from "@storybook/react-vite";

import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
} from "../../../src/ui/base-ui/avatar.js";
import {
  ThreadRow,
  ThreadRowBody,
  ThreadRowFooter,
  ThreadRowHeader,
  ThreadRowIndicator,
  ThreadRowList,
  ThreadRowMedia,
  ThreadRowMeta,
} from "../../../src/ui/base-ui/thread-row.js";
import guide from "./thread-row.docs.md?raw";

const meta = {
  title: "Components/ThreadRow",
  component: ThreadRow,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
  decorators: [
    (Story) => (
      <div className="w-[358px] rounded-lg bg-surface-raised">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ThreadRow>;

export default meta;

type Story = StoryObj<typeof meta>;

function Avatars({ names }: { names: string[] }) {
  return (
    <AvatarGroup>
      {names.map((name) => (
        <Avatar key={name} size="sm">
          <AvatarFallback>{name}</AvatarFallback>
        </Avatar>
      ))}
    </AvatarGroup>
  );
}

/** Open, unread and quiet threads in one list. */
export const Playground: Story = {
  render: () => (
    <ThreadRowList>
      <li>
        <ThreadRow>
          <ThreadRowHeader>
            <ThreadRowMedia>
              <Avatars names={["V", "S"]} />
            </ThreadRowMedia>
          </ThreadRowHeader>
          <ThreadRowMeta>
            <span>Vee</span>
            <span>2h</span>
            <span>·</span>
            <span>Home</span>
          </ThreadRowMeta>
          <ThreadRowBody>
            Hero headline wraps to three lines on 13″. Can we try 64px?
          </ThreadRowBody>
          <ThreadRowFooter>
            <span>2 replies</span> · Claude 58m
          </ThreadRowFooter>
        </ThreadRow>
      </li>
      <li>
        <ThreadRow selected unread>
          <ThreadRowHeader>
            <ThreadRowMedia>
              <Avatars names={["A"]} />
            </ThreadRowMedia>
            <ThreadRowIndicator dot />
          </ThreadRowHeader>
          <ThreadRowMeta>
            <span>Ana</span>
            <span>Yesterday</span>
          </ThreadRowMeta>
          <ThreadRowBody>Copy button needs a copied state.</ThreadRowBody>
        </ThreadRow>
      </li>
    </ThreadRowList>
  ),
};
