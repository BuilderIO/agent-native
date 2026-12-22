import { resolveCodeLayerTarget } from "../../shared/code-layer.js";
import { parseReviewAnchor } from "../../shared/review-anchor.js";
import type { ReviewNodeStatus } from "../../shared/review-node-reference.js";
import { readLiveSourceFile } from "../source-workspace.js";
import { readScreenFile, reviewAgentScreenFacts } from "./review-agent.js";

export interface ResolvedReviewNode {
  status: ReviewNodeStatus;
  name: string | null;
  type: string | null;
}

const UNKNOWN: ResolvedReviewNode = {
  status: "unknown",
  name: null,
  type: null,
};

function isAmbiguousMatch(message: string | undefined): boolean {
  const count = /matched (\d+) code layer nodes/.exec(message ?? "")?.[1];
  return count !== undefined && Number(count) > 1;
}

export async function resolveReviewNodes(
  design: { id: string; data: string },
  threads: ReadonlyArray<{
    key: string;
    screenId: string | null;
    anchor: unknown;
  }>,
): Promise<Map<string, ResolvedReviewNode>> {
  const result = new Map<string, ResolvedReviewNode>();
  const sources = new Map<
    string,
    Promise<{ content: string; filename: string; id: string } | null>
  >();
  const loadSource = (screenId: string) => {
    let source = sources.get(screenId);
    if (!source) {
      source = (async () => {
        try {
          const facts = await reviewAgentScreenFacts(design, screenId);
          if (!facts.capabilities.canApply) return null;
          const file = await readScreenFile(design.id, screenId);
          const live = await readLiveSourceFile(file);
          return {
            content: live.content,
            filename: file.filename,
            id: file.id,
          };
        } catch (error) {
          console.warn("[review] could not read a screen's source", error);
          return null;
        }
      })();
      sources.set(screenId, source);
    }
    return source;
  };
  for (const thread of threads) {
    const anchor = parseReviewAnchor(thread.anchor);
    if (!anchor?.nodeId || !thread.screenId) {
      result.set(thread.key, UNKNOWN);
      continue;
    }
    const source = await loadSource(thread.screenId);
    if (!source) {
      result.set(thread.key, UNKNOWN);
      continue;
    }
    const { resolution } = resolveCodeLayerTarget(
      source.content,
      {
        nodeId: anchor.nodeId,
        ...(anchor.selector ? { selector: anchor.selector } : {}),
      },
      {
        source: {
          kind: "design-file",
          sourceType: "inline",
          designId: design.id,
          fileId: source.id,
          filename: source.filename,
        },
      },
    );
    if (resolution.status === "resolved" && resolution.node) {
      result.set(thread.key, {
        status: "present",
        name: resolution.node.layerName || null,
        type: resolution.node.tag || null,
      });
    } else {
      result.set(
        thread.key,
        isAmbiguousMatch(resolution.message)
          ? { status: "present", name: null, type: null }
          : { status: "missing", name: null, type: null },
      );
    }
  }
  return result;
}
