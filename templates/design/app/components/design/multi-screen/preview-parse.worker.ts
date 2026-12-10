import { parse } from "parse5";

import {
  sourceDocumentProvenanceFromTree,
  type SourceDocumentProvenance,
} from "../../../../shared/preview-source-provenance";
import {
  runtimeSrcSpansFromTree,
  type SrcSpan,
} from "../design-canvas/runtime-src-spans";

export type PreviewParseRequest = {
  kind: "preview";
  id: number;
  content: string;
};

export type PreviewParseResponse = {
  kind: "preview";
  id: number;
  provenance: SourceDocumentProvenance;
  runtimeSpans: SrcSpan[];
};

self.onmessage = (event: MessageEvent<PreviewParseRequest>) => {
  const request = event.data;
  // One parse serves both: source locations add fields but never change the tree.
  const root = parse(request.content, { sourceCodeLocationInfo: true });
  const response: PreviewParseResponse = {
    kind: "preview",
    id: request.id,
    provenance: sourceDocumentProvenanceFromTree(root, request.content),
    runtimeSpans: runtimeSrcSpansFromTree(root),
  };
  self.postMessage(response);
};
