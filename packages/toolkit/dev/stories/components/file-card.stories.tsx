import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
} from "../../../src/ui/base-ui/avatar.js";
import {
  FileCard,
  FileCardFooter,
  FileCardGrid,
  FileCardMedia,
  FileCardSkeleton,
  FileCardSubtitle,
  FileCardText,
  FileCardTitle,
  FileCardTrailing,
} from "../../../src/ui/base-ui/file-card.js";
import guide from "./file-card.docs.md?raw";

const meta = {
  title: "Components/File Card",
  component: FileCardGrid,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
} satisfies Meta<typeof FileCardGrid>;
export default meta;
type Story = StoryObj<typeof meta>;

const cover = new URL(
  "../../../../../templates/assets/public/library-presets/prismatic-paper-cut/kirigami.webp",
  import.meta.url,
).href;
const onboarding = new URL(
  "../../../../../templates/assets/public/library-presets/prismatic-paper-cut/paper-rainbow.webp",
  import.meta.url,
).href;
const files = [
  {
    id: "a",
    preview: cover,
    title: "Landing page",
    edited: "Edited 6 minutes ago",
    people: ["A", "M"],
  },
  {
    id: "b",
    title: "A very long design title that has to truncate on one line",
    edited: "Edited yesterday",
    people: [],
  },
  {
    id: "c",
    preview: onboarding,
    title: "Onboarding",
    edited: "Edited 3 weeks ago",
    people: ["J"],
  },
];

function Files() {
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(["a"]),
  );
  return (
    <FileCardGrid
      aria-label="Files"
      selectedIds={selected}
      onSelectedIdsChange={setSelected}
      onOpen={() => {}}
    >
      {files.map((file) => (
        <FileCard key={file.id} fileId={file.id}>
          <FileCardMedia>
            {file.preview && (
              <img
                src={file.preview}
                alt=""
                className="h-full w-full object-cover"
              />
            )}
          </FileCardMedia>
          <FileCardFooter>
            <FileCardText>
              <FileCardTitle>{file.title}</FileCardTitle>
              <FileCardSubtitle>{file.edited}</FileCardSubtitle>
            </FileCardText>
            {file.people.length > 0 ? (
              <FileCardTrailing>
                <AvatarGroup>
                  {file.people.map((person) => (
                    <Avatar key={person}>
                      <AvatarFallback>{person}</AvatarFallback>
                    </Avatar>
                  ))}
                </AvatarGroup>
              </FileCardTrailing>
            ) : null}
          </FileCardFooter>
        </FileCard>
      ))}
    </FileCardGrid>
  );
}

/** Click selects; Shift and Cmd/Ctrl extend; the first card starts selected. */
export const Playground: Story = {
  args: {
    selectedIds: new Set(),
    onSelectedIdsChange: () => {},
    onOpen: () => {},
  },
  render: () => <Files />,
};

/** The loading state has the same geometry as a file. */
export const Loading: Story = {
  args: {
    selectedIds: new Set(),
    onSelectedIdsChange: () => {},
    onOpen: () => {},
  },
  render: () => (
    <ul className="file-card-grid">
      <FileCardSkeleton />
      <FileCardSkeleton />
      <FileCardSkeleton />
    </ul>
  ),
};
