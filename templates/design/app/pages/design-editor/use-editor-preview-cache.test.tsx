import { clearShaderRuntimeScriptCache } from "@shared/shader-fills";
import { clearSourceContentHashCache } from "@shared/source-workspace";
// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import { clearScreenContentSignatureCache } from "./selection-state";
import { useEditorPreviewCache } from "./use-editor-preview-cache";

vi.mock("@shared/shader-fills", () => ({
  clearShaderRuntimeScriptCache: vi.fn(),
}));
vi.mock("@shared/source-workspace", () => ({
  clearSourceContentHashCache: vi.fn(),
}));
vi.mock("./selection-state", () => ({
  clearScreenContentSignatureCache: vi.fn(),
}));

it("releases caches only after the last editor leaves without a same-commit replacement", async () => {
  const clearCaches = [
    clearShaderRuntimeScriptCache,
    clearSourceContentHashCache,
    clearScreenContentSignatureCache,
  ];
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const root = createRoot(document.createElement("div"));
  function Editor() {
    useEditorPreviewCache();
    return null;
  }
  const render = (keys: string[]) =>
    act(async () => root.render(keys.map((key) => <Editor key={key} />)));

  try {
    await render(["first", "peer"]);
    await render(["peer"]);
    for (const clear of clearCaches) expect(clear).not.toHaveBeenCalled();

    await render(["replacement"]);
    for (const clear of clearCaches) expect(clear).not.toHaveBeenCalled();

    await render([]);
    for (const clear of clearCaches) expect(clear).toHaveBeenCalledOnce();
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
