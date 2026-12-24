// @vitest-environment happy-dom

import {
  BLOCK_IDENTITY_ATTR,
  blockContentHashesByPath,
  editorBlockIdsOf,
} from "@shared/block-identity-ids";
import { nfmToDoc, type PMNode } from "@shared/nfm";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getSchema } from "@tiptap/core";
import { prosemirrorJSONToYXmlFragment } from "@tiptap/y-tiptap";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

import { TooltipProvider } from "@/components/ui/tooltip";

const hooks = vi.hoisted(() => ({ callAction: vi.fn() }));
vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  callAction: hooks.callAction,
}));
vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string) => key,
}));

import { createVisualEditorExtensions, VisualEditor } from "./VisualEditor";

const TEXT = "Alpha paragraph";
const ID = "block_alpha";

describe("block IDs on a page opened from this browser's saved copy", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;
  let ydoc: Y.Doc;
  let sent: Uint8Array[];

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("{}", {
            headers: { "content-type": "application/json" },
          }),
      ),
    );
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    ydoc = new Y.Doc();
    prosemirrorJSONToYXmlFragment(
      getSchema(createVisualEditorExtensions()),
      nfmToDoc(TEXT),
      ydoc.getXmlFragment("default"),
    );
    sent = [];
    ydoc.on("update", (update: Uint8Array, origin: unknown) => {
      if (origin !== "remote") sent.push(update);
    });
    const { shape } = editorBlockIdsOf(nfmToDoc(TEXT) as PMNode);
    hooks.callAction.mockReset();
    hooks.callAction.mockImplementation(async (name: string) =>
      name === "get-body-block-ids"
        ? {
            ids: {
              shape,
              idsByPath: { "0": ID },
              contentByPath: blockContentHashesByPath(TEXT),
            },
          }
        : {},
    );
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    queryClient.clear();
    ydoc.destroy();
    container.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function render(collabFromLocalCopy: boolean) {
    await act(async () =>
      root.render(
        createElement(
          MemoryRouter,
          null,
          createElement(
            TooltipProvider,
            null,
            createElement(
              QueryClientProvider,
              { client: queryClient },
              createElement(VisualEditor, {
                documentId: "page",
                content: TEXT,
                contentUpdatedAt: "2026-10-06T00:00:00.000Z",
                contentRevision: "ids-0",
                onChange: () => {},
                ydoc,
                collabSynced: true,
                collabFromLocalCopy,
                editable: true,
                blockLinks: true,
              }),
            ),
          ),
        ),
      ),
    );
    await act(async () => vi.advanceTimersByTimeAsync(200));
  }

  const heldId = () =>
    (ydoc.getXmlFragment("default").get(0) as Y.XmlElement).getAttribute(
      BLOCK_IDENTITY_ATTR,
    );

  it("sends no IDs the server's copy already has", async () => {
    await render(true);
    const server = new Y.Doc();
    Y.applyUpdate(server, Y.encodeStateAsUpdate(ydoc));
    (server.getXmlFragment("default").get(0) as Y.XmlElement).setAttribute(
      BLOCK_IDENTITY_ATTR,
      ID,
    );
    act(() => Y.applyUpdate(ydoc, Y.encodeStateAsUpdate(server), "remote"));
    server.destroy();
    await render(false);

    expect(heldId()).toBe(ID);
    expect(sent).toEqual([]);
  });

  it("adds the IDs the server's copy lacks once the server has answered", async () => {
    await render(true);
    expect(heldId()).toBeUndefined();

    await render(false);
    expect(heldId()).toBe(ID);
  });
});
