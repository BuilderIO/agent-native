import { ok } from "node:assert/strict";

import {
  buildCodeLayerProjection,
  buildCodeLayerTree,
} from "@shared/code-layer";
import { sourceContentHash } from "@shared/source-workspace";
import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";

import { designMetadataQueryKey } from "../design-query-key";
import { prepareAcceptedSourceContent } from "../source-publication";
import { runLayerRename } from "./layer-rename";

vi.mock("@agent-native/toolkit/ui/base-ui/toast", async () => {
  const { sonnerShapedToast } =
    await import("@/test-support/sonner-shaped-toast");
  const recorded = (() => ({ toast: { error: vi.fn() } }))();
  return { toast: sonnerShapedToast(recorded.toast) };
});

it("renames a loaded screen while preserving loaded edits and ignoring unloaded bodies", () => {
  const files = [
    { id: "one", filename: "one.html", fileType: "html", content: "saved" },
    { id: "two", filename: "two.html", fileType: "html", content: "" },
  ];
  const mutateAsync = vi.fn().mockResolvedValue({ files: [] });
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
      renameScreenMutation: { mutateAsync },
    } as unknown as Parameters<typeof runLayerRename>[0],
    "one",
    "renamed",
  );
  expect(getScreenContent).toHaveBeenCalledTimes(1);
  expect(mutateAsync).toHaveBeenCalledWith(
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
  );
});

it("preserves edited bodies even when their preview dependencies failed", () => {
  const files = [
    { id: "one", filename: "one.html", fileType: "html", content: "saved" },
    { id: "two", filename: "two.html", fileType: "html", content: "saved" },
  ];
  const mutateAsync = vi.fn().mockResolvedValue({ files: [] });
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
      renameScreenMutation: { mutateAsync },
      t: (key: string) => key,
    } as unknown as Parameters<typeof runLayerRename>[0],
    "one",
    "renamed",
  );
  expect(mutateAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      contentOverrides: [
        {
          fileId: "two",
          content: '<a data-screen="one.html">edited</a>',
          expectedVersionHash: sourceContentHash("saved"),
        },
      ],
    }),
  );
});

it("renames a screen whose source has not loaded", () => {
  const loaded = {
    id: "one",
    filename: "one.html",
    fileType: "html",
    content: "saved",
  };
  const mutateAsync = vi.fn().mockResolvedValue({ files: [] });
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
      renameScreenMutation: { mutateAsync },
    } as unknown as Parameters<typeof runLayerRename>[0],
    "two",
    "renamed",
  );
  expect(mutateAsync).toHaveBeenCalledWith(
    expect.objectContaining({ id: "two" }),
  );
});

it("does not rename the file when the shown screen name is committed unchanged", () => {
  const files = [
    { id: "one", filename: "index.html", fileType: "html", content: "saved" },
  ];
  const mutateAsync = vi.fn().mockResolvedValue({ files: [] });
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
      renameScreenMutation: { mutateAsync },
    } as unknown as Parameters<typeof runLayerRename>[0],
    "one",
    "Home",
  );
  expect(mutateAsync).not.toHaveBeenCalled();
});

it("rolls back the failed screen while a second screen rename is pending", async () => {
  const files = ["one", "two"].map((id) => ({
    id,
    filename: `${id}.html`,
    fileType: "html",
    content: "<main></main>",
    updatedAt: "2026-11-30T00:00:00.000Z",
  }));
  const queryClient = new QueryClient();
  const queryKey = designMetadataQueryKey("design");
  queryClient.setQueryData(queryKey, { files });
  const readFilenames = () => {
    const design = queryClient.getQueryData<{ files: typeof files }>(queryKey);
    ok(design);
    return design.files.map((file) => file.filename);
  };
  const pending = new Map<
    string,
    { resolve: (result: unknown) => void; reject: (reason: Error) => void }
  >();
  const observer = new MutationObserver(queryClient, {
    mutationFn: ({ id }: { id: string }) =>
      new Promise<unknown>((resolve, reject) =>
        pending.set(id, { resolve, reject }),
      ),
  });
  const unsubscribe = observer.subscribe(() => {});
  const attempts = new Map<string, Promise<unknown>>();
  const mutateAsync = (...options: Parameters<typeof observer.mutate>) => {
    const attempt = observer.mutate(...options);
    attempts.set(options[0].id, attempt);
    return attempt;
  };
  const failure = new Error("First rename failed");
  const args = {
    canEditDesign: true,
    files,
    screenFiles: files,
    serverFiles: [],
    overviewScreens: [],
    applyFileContentUpdate: vi.fn(),
    queryClient,
    id: "design",
    renameScreenMutation: {
      mutate: (...options: Parameters<typeof mutateAsync>) => {
        void mutateAsync(...options);
      },
      mutateAsync,
    },
  } as unknown as Parameters<typeof runLayerRename>[0];

  try {
    runLayerRename(args, "one", "First pending");
    runLayerRename(args, "two", "Second pending");
    expect(readFilenames()).toEqual([
      "First pending.html",
      "Second pending.html",
    ]);

    await vi.waitFor(() => expect(pending.size).toBe(2));
    const firstAttempt = attempts.get("one");
    const firstRequest = pending.get("one");
    ok(firstAttempt && firstRequest);
    firstRequest.reject(failure);
    await expect(firstAttempt).rejects.toBe(failure);
    await vi.waitFor(() =>
      expect(readFilenames()).toEqual(["one.html", "Second pending.html"]),
    );
  } finally {
    pending.get("two")?.resolve({ files: [] });
    unsubscribe();
  }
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
