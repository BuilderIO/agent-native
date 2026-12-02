import { clearShaderRuntimeScriptCache } from "@shared/shader-fills";
import { clearSourceContentHashCache } from "@shared/source-workspace";
import { useEffect } from "react";

import { clearScreenContentSignatureCache } from "./selection-state";

let editorCount = 0;

export function useEditorPreviewCache(): void {
  useEffect(() => {
    editorCount++;
    return () => {
      editorCount--;
      if (editorCount !== 0) return;

      queueMicrotask(() => {
        if (editorCount !== 0) return;
        clearShaderRuntimeScriptCache();
        clearSourceContentHashCache();
        clearScreenContentSignatureCache();
      });
    };
  }, []);
}
