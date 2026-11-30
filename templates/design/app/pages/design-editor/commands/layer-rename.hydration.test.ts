import { ok } from "node:assert/strict";

import {
  buildCodeLayerProjection,
  buildCodeLayerTree,
} from "@shared/code-layer";
import { sourceContentHash } from "@shared/source-workspace";
import { QueryClient } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";

import { prepareAcceptedSourceContent } from "../source-publication";
import { runLayerRename } from "./layer-rename";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

it("renames a loaded screen while preserving loaded edits and ignoring unloaded bodies", () => {
  const files = [
    { id: "one", filename: "one.html", fileType: "html", content: "saved" },
    { id: "two", filename: "two.html", fileType: "html", content: "" },
  ];
  const mutate = vi.fn();
  const getScreenContent = vi.fn(() => "edited");
  runLayerRename(
    {
      canEditDesign: true,
      files,
      screenFiles: files,
      serverFiles: [files[0]],
      overviewScreens: [
        { id: "one", sourceState: "ready", sourceType: "inline" },
        { id: "two", sourceState: "unloaded", sourceType: "inline" },
      ],
      designSourceType: "inline",
      getScreenContent,
      queryClient: new QueryClient(),
      renameScreenMutation: { mutate },
    } as unknown as Parameters<typeof runLayerRename>[0],
    "one",
    "renamed",
  );
  expect(getScreenContent).toHaveBeenCalledTimes(1);
  expect(mutate).toHaveBeenCalledWith(
    expect.objectContaining({
      id: "one",
      contentOverrides: [
        {
          fileId: "one",
          content: "edited",
          expectedVersionHash: sourceContentHash("saved"),
        },
      ],
    }),
    expect.any(Object),
  );
});

it("preserves edited bodies even when their preview dependencies failed", () => {
  const files = [
    { id: "one", filename: "one.html", fileType: "html", content: "saved" },
    { id: "two", filename: "two.html", fileType: "html", content: "saved" },
  ];
  const mutate = vi.fn();
  runLayerRename(
    {
      canEditDesign: true,
      files,
      screenFiles: files,
      serverFiles: files,
      overviewScreens: [
        { id: "one", sourceState: "ready" },
        { id: "two", sourceState: "error" },
      ],
      getScreenContent: (id: string) =>
        id === "two" ? '<a data-screen="one.html">edited</a>' : "saved",
      designSourceType: "inline",
      queryClient: new QueryClient(),
      renameScreenMutation: { mutate },
      t: (key: string) => key,
    } as unknown as Parameters<typeof runLayerRename>[0],
    "one",
    "renamed",
  );
  expect(mutate).toHaveBeenCalledWith(
    expect.objectContaining({
      contentOverrides: [
        {
          fileId: "two",
          content: '<a data-screen="one.html">edited</a>',
          expectedVersionHash: sourceContentHash("saved"),
        },
      ],
    }),
    expect.any(Object),
  );
});

it("renames a screen whose source has not loaded", () => {
  const loaded = {
    id: "one",
    filename: "one.html",
    fileType: "html",
    content: "saved",
  };
  const mutate = vi.fn();
  runLayerRename(
    {
      canEditDesign: true,
      files: [loaded],
      screenFiles: [loaded, { id: "two", filename: "two.html" }],
      serverFiles: [loaded],
      overviewScreens: [
        { id: "one", sourceState: "ready", sourceType: "inline" },
        { id: "two", sourceState: "unloaded", sourceType: "inline" },
      ],
      designSourceType: "inline",
      getScreenContent: () => "saved",
      queryClient: new QueryClient(),
      renameScreenMutation: { mutate },
    } as unknown as Parameters<typeof runLayerRename>[0],
    "two",
    "renamed",
  );
  expect(mutate).toHaveBeenCalledWith(
    expect.objectContaining({ id: "two" }),
    expect.any(Object),
  );
});

it("does not rename the file when the shown screen name is committed unchanged", () => {
  const files = [
    { id: "one", filename: "index.html", fileType: "html", content: "saved" },
  ];
  const mutate = vi.fn();
  runLayerRename(
    {
      canEditDesign: true,
      files,
      screenFiles: files,
      serverFiles: files,
      overviewScreens: [{ id: "one", sourceState: "ready" }],
      designSourceType: "inline",
      getScreenContent: () => "saved",
      queryClient: new QueryClient(),
      renameScreenMutation: { mutate },
    } as unknown as Parameters<typeof runLayerRename>[0],
    "one",
    "Home",
  );
  expect(mutate).not.toHaveBeenCalled();
});

it("preserves the selected layers through a rename that stamps source identities", () => {
  const content = `<!doctype html><html><body>
    <div data-agent-native-layer-name="Alpha">Alpha</div>
    <div data-agent-native-layer-name="Beta">Beta</div>
  </body></html>`;
  const fileId = "screen";
  const source = { kind: "design-file", fileId } as const;
  const projection = buildCodeLayerProjection(content, { source });
  const alpha = projection.nodes.find((node) => node.layerName === "Alpha");
  const beta = projection.nodes.find((node) => node.layerName === "Beta");
  ok(alpha);
  ok(beta);
  let selected = [alpha.id, beta.id];
  let saved = content;

  runLayerRename(
    {
      activeFile: { id: fileId },
      canEditDesign: true,
      files: [{ id: fileId, content }],
      screenFiles: [],
      codeLayerOwnerByNodeId: new Map([
        [
          alpha.id,
          { fileId, node: alpha, tree: buildCodeLayerTree(projection) },
        ],
      ]),
      getFreshActiveContent: () => content,
      applyFileContentUpdate: (_fileId: string, nextContent: string) => {
        const publication = prepareAcceptedSourceContent(nextContent, {
          fileId,
          previousContent: content,
        });
        saved = publication.content;
        return { status: "accepted", ...publication };
      },
      setSelectedLayerIdsState: (
        update: string[] | ((current: string[]) => string[]),
      ) => {
        selected = typeof update === "function" ? update(selected) : update;
      },
    } as unknown as Parameters<typeof runLayerRename>[0],
    alpha.id,
    "Renamed Alpha",
  );

  const published = buildCodeLayerProjection(saved, { source });
  expect(
    selected.map(
      (id) => published.nodes.find((node) => node.id === id)?.layerName,
    ),
  ).toEqual(["Renamed Alpha", "Beta"]);
});
