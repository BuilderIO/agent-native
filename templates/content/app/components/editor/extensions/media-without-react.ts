import { Plugin } from "@tiptap/pm/state";

export function blankMediaWithoutReact(nodeName: string): Plugin {
  return new Plugin({
    props: {
      nodeViews: {
        [nodeName]: (_node, view) => ({
          dom: view.dom.ownerDocument.createElement("div"),
        }),
      },
    },
  });
}
