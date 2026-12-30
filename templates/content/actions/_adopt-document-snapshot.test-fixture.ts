import { prosemirrorJSONToYXmlFragment } from "@tiptap/y-tiptap";
import * as Y from "yjs";

import { createContentEditorStructuralSchema } from "../shared/content-editor-structural-schema.js";
import { nfmToDoc } from "../shared/nfm.js";

/** Like an editor, keep the prior Yjs history when replacing the page. */
export function pageState(content: string, previous?: Uint8Array) {
  const doc = new Y.Doc();
  try {
    if (previous) Y.applyUpdate(doc, previous);
    const fragment = doc.getXmlFragment("default");
    fragment.delete(0, fragment.length);
    prosemirrorJSONToYXmlFragment(
      createContentEditorStructuralSchema(),
      nfmToDoc(content),
      fragment,
    );
    return Y.encodeStateAsUpdate(doc);
  } finally {
    doc.destroy();
  }
}
