import * as Y from "yjs";

import {
  compareLiveBody,
  materializeLiveBody,
} from "../../shared/live-body.js";
import { updateToPage } from "./live-page.js";

function reads(doc: Y.Doc, content: string): "match" | "equivalent" | null {
  try {
    const read = compareLiveBody(materializeLiveBody(doc), content);
    return read === "match" || read === "equivalent" ? read : null;
  } catch {
    // coercion-ok: a live copy that can't be read isn't known to read `content`
    return null;
  }
}

/** How much text each Yjs client wrote in `doc`. */
function textByClient(doc: Y.Doc): Map<number, number> {
  const written = new Map<number, number>();
  for (const [client, structs] of doc.store.clients) {
    let length = 0;
    for (const struct of structs)
      if (
        struct instanceof Y.Item &&
        !struct.deleted &&
        struct.parentSub === null
      )
        length += struct.length;
    if (length > 0) written.set(client, length);
  }
  return written;
}

/** `live`, which reads `shown`, brought to `page`; null when that fails. */
function broughtTo(
  live: Y.Doc,
  shown: string,
  page: string,
): { update: Uint8Array; writers: number[] | null } | null {
  const update = updateToPage(live, shown, page);
  if (!update) return null;
  const copy = new Y.Doc();
  try {
    Y.applyUpdate(copy, Y.encodeStateAsUpdate(live));
    Y.applyUpdate(copy, update);
    if (!reads(copy, page)) return null;
    const had = textByClient(live);
    const has = textByClient(copy);
    const putBack = [...has].some(
      ([client, length]) => length > (had.get(client) ?? 0),
    );
    const writers = [...had]
      .filter(([client, length]) => (has.get(client) ?? 0) < length)
      .map(([client]) => client);
    return { update, writers: putBack ? null : writers };
  } finally {
    copy.destroy();
  }
}

/**
 * The update that takes the typing of a rejected `draft` out of `live`, so that
 * it reads `saved`. A draft is what its editor showed, so it can hold what
 * someone else typed or deleted and hasn't saved, and that person hasn't
 * rejected anything. So all of it has to be by one writer that `mayTakeOut`
 * allows, and nothing may have to be put back: Yjs doesn't say who deleted
 * something. `held` is the newest saved body the live copy is known to have
 * held; what was saved after it isn't missing because someone deleted it.
 */
export function updateWithoutRejected(args: {
  live: Y.Doc;
  draft: string;
  held: string | null;
  saved: string;
  mayTakeOut: (writer: number) => boolean;
}): Uint8Array | null {
  const { live, draft, held, saved, mayTakeOut } = args;
  if (draft === saved || reads(live, draft) !== "match") return null;
  const toSaved = broughtTo(live, draft, saved);
  if (!toSaved) return null;
  const isRejected = (writers: number[] | null | undefined) =>
    writers?.length === 1 && writers.every(mayTakeOut);
  return isRejected(toSaved.writers) ||
    (held !== null && isRejected(broughtTo(live, draft, held)?.writers))
    ? toSaved.update
    : null;
}
