import type { Node as PMNode, Schema } from "@tiptap/pm/model";

import {
  docToNfm,
  parseNfmWithLosses,
  type NfmParseLoss,
} from "../../shared/nfm.js";

export type EditorBodyBuild =
  | { kind: "built"; root: PMNode }
  | { kind: "parse_losses"; losses: NfmParseLoss[] }
  | { kind: "unrepresentable"; detail?: string }
  | { kind: "schema_drops" };

export function buildEditorBody(
  markdown: string,
  schema: Schema,
): EditorBodyBuild {
  const { doc: parsed, losses } = parseNfmWithLosses(markdown);
  if (losses.length > 0) return { kind: "parse_losses", losses };
  let root: PMNode;
  try {
    root = schema.nodeFromJSON(parsed);
    root.check();
  } catch (error) {
    return {
      kind: "unrepresentable",
      ...(error instanceof Error ? { detail: error.message } : {}),
    };
  }
  if (docToNfm(root.toJSON()) !== docToNfm(parsed)) {
    return { kind: "schema_drops" };
  }
  return { kind: "built", root };
}
