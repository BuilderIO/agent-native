import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

import { FileTable, FileTableRow } from "../../../src/ui/base-ui/file-table.js";
import {
  TableBody,
  TableCell,
  TableColumnHeaderCell,
  TableFile,
  TableHeader,
  TableMedia,
  TableRow,
} from "../../../src/ui/base-ui/table.js";
import guide from "./file-table.docs.md?raw";

const meta = {
  title: "Components/File Table",
  component: FileTable,
  parameters: { layout: "padded", docs: { description: { component: guide } } },
} satisfies Meta<typeof FileTable>;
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
    edited: "6 minutes ago",
    created: "Yesterday",
  },
  { id: "b", title: "Pricing", edited: "3 hours ago", created: "6 days ago" },
  {
    id: "c",
    preview: onboarding,
    title: "Onboarding flow",
    edited: "Yesterday",
    created: "Last month",
  },
];

function FileTableDemo() {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  return (
    <FileTable
      aria-label="Files"
      selectedIds={selected}
      onSelectedIdsChange={setSelected}
      onOpen={() => {}}
    >
      <TableHeader>
        <TableRow>
          <TableColumnHeaderCell>Name</TableColumnHeaderCell>
          <TableColumnHeaderCell>Edited</TableColumnHeaderCell>
          <TableColumnHeaderCell>Created</TableColumnHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        {files.map((file) => (
          <FileTableRow key={file.id} fileId={file.id}>
            <TableCell>
              <TableFile>
                <TableMedia>
                  {file.preview && (
                    <img
                      src={file.preview}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  )}
                </TableMedia>
                {file.title}
              </TableFile>
            </TableCell>
            <TableCell>{file.edited}</TableCell>
            <TableCell>{file.created}</TableCell>
          </FileTableRow>
        ))}
      </TableBody>
    </FileTable>
  );
}

/** Click, Shift-click and Cmd-click select; Enter or a double click opens. */
export const Default: Story = {
  args: {
    selectedIds: new Set<string>(),
    onSelectedIdsChange: () => {},
    onOpen: () => {},
  },
  render: () => <FileTableDemo />,
};
