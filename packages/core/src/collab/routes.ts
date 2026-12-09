import {
  defineEventHandler,
  setResponseStatus,
  setResponseHeader,
  getRouterParam,
  getQuery,
  getRequestHeader,
} from "h3";
import type { H3Event } from "h3";
import * as Y from "yjs";

import { readCollabBody } from "./payload.js";
import { uint8ArrayToBase64, base64ToUint8Array } from "./storage.js";
import * as manager from "./ydoc-manager.js";
import { searchAndReplace as doSearchAndReplace } from "./ydoc-manager.js";

/**
 * The client's state vector, or null when it is not one. A vector is a flat
 * list of clocks, read in one pass and bounded by the URL, so reading it
 * here is not the document decode live copies keep off this thread.
 */
function readStateVector(encoded: string): Uint8Array | null {
  try {
    const stateVector = base64ToUint8Array(encoded);
    Y.decodeStateVector(stateVector);
    return stateVector;
    // coercion-ok: null is this reader's typed "not a state vector"; the route answers 400
  } catch {
    return null;
  }
}

/**
 * Seeds a doc nothing has written yet, before a state read answers. True once
 * the doc holds a seed, this one or one that got there first.
 */
export type CollabUnwrittenSeeder = (docId: string) => Promise<boolean>;

const UNWRITTEN_DOC_STATE = Y.encodeStateAsUpdate(new Y.Doc());

function isUnwrittenDocState(state: Uint8Array): boolean {
  return (
    state.length === UNWRITTEN_DOC_STATE.length &&
    state.every((byte, index) => byte === UNWRITTEN_DOC_STATE[index])
  );
}

function isEmptyStateVector(stateVector: Uint8Array): boolean {
  return Y.decodeStateVector(stateVector).size === 0;
}

export const getCollabState = defineEventHandler(async (event: H3Event) => {
  setResponseHeader(event, "Cache-Control", "private, no-store");
  const docId = getRouterParam(event, "docId");
  if (!docId) {
    setResponseStatus(event, 400);
    return { error: "docId required" };
  }

  const query = getQuery(event);
  const encodedStateVector =
    typeof query.stateVector === "string" ? query.stateVector : null;
  let activityBaseline:
    | { status: "ready"; version: number; cursor: string }
    | { status: "unavailable" }
    | undefined;
  if (getRequestHeader(event, "x-agent-native-poll-baseline") === "1") {
    try {
      const { getCurrentPollBaseline } = await import("../server/poll.js");
      activityBaseline = {
        status: "ready",
        ...(await getCurrentPollBaseline()),
      };
    } catch {
      activityBaseline = { status: "unavailable" };
    }
  }
  let clientStateVector: Uint8Array | null = null;
  if (encodedStateVector !== null) {
    clientStateVector = readStateVector(encodedStateVector);
    if (!clientStateVector) {
      setResponseStatus(event, 400);
      return { error: "stateVector must be a base64-encoded Yjs state vector" };
    }
  }
  const readState = async (): Promise<{
    state: Uint8Array;
    serverStateVector: Uint8Array | null;
  }> => {
    if (!clientStateVector) {
      return { state: await manager.getState(docId), serverStateVector: null };
    }
    const diff = await manager.getIncUpdateWithStateVector(
      docId,
      clientStateVector,
    );
    return { state: diff.update, serverStateVector: diff.stateVector };
  };
  let { state, serverStateVector } = await readState();
  const seedUnwritten = event.context._collabSeedUnwritten as
    | CollabUnwrittenSeeder
    | undefined;
  if (
    seedUnwritten &&
    isUnwrittenDocState(state) &&
    (!clientStateVector || isEmptyStateVector(clientStateVector)) &&
    (await seedUnwritten(docId))
  ) {
    ({ state, serverStateVector } = await readState());
  }
  return {
    docId,
    state: uint8ArrayToBase64(state),
    ...(serverStateVector
      ? { stateVector: uint8ArrayToBase64(serverStateVector) }
      : {}),
    ...(activityBaseline ? { activityBaseline } : {}),
  };
});

export const postCollabUpdate = defineEventHandler(async (event: H3Event) => {
  const docId = getRouterParam(event, "docId");
  if (!docId) {
    setResponseStatus(event, 400);
    return { error: "docId required" };
  }

  const rawBody = await readCollabBody(event);
  const { update, requestSource } = rawBody as {
    update?: string;
    requestSource?: string;
  };

  if (!update) {
    setResponseStatus(event, 400);
    return { error: "update (base64) required" };
  }

  const binary = base64ToUint8Array(update);
  const outcome = await manager.applyUpdate(docId, binary, requestSource);

  return outcome ? { ok: true, ...outcome } : { ok: true };
});

export const postCollabText = defineEventHandler(async (event: H3Event) => {
  const docId = getRouterParam(event, "docId");
  if (!docId) {
    setResponseStatus(event, 400);
    return { error: "docId required" };
  }

  const rawBody = await readCollabBody(event);
  const { text, fieldName, requestSource } = rawBody as {
    text?: string;
    fieldName?: string;
    requestSource?: string;
  };

  if (text === undefined) {
    setResponseStatus(event, 400);
    return { error: "text required" };
  }

  const result = await manager.applyText(
    docId,
    text,
    fieldName ?? "content",
    requestSource ?? "agent",
  );

  return { ok: true, text: result };
});

export const postCollabSearchReplace = defineEventHandler(
  async (event: H3Event) => {
    const docId = getRouterParam(event, "docId");
    if (!docId) {
      setResponseStatus(event, 400);
      return { error: "docId required" };
    }

    const rawBody = await readCollabBody(event);
    const { find, replace, requestSource } = rawBody as {
      find?: string;
      replace?: string;
      requestSource?: string;
    };

    if (!find) {
      setResponseStatus(event, 400);
      return { error: "find required" };
    }

    const result = await doSearchAndReplace(
      docId,
      find,
      replace ?? "",
      requestSource ?? "agent",
    );

    return { ok: true, found: result.found };
  },
);
