import { find } from "linkifyjs";

export function linkifyMessage(root: DocumentFragment) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let node: Node | null;
  while ((node = walker.nextNode())) {
    if (!node.parentElement?.closest("a, style, script, code, pre, textarea")) {
      nodes.push(node as Text);
    }
  }
  for (const text of nodes) {
    const value = text.data;
    const matches = find(value).filter((match) =>
      /^(?:https?:|mailto:)/i.test(match.href),
    );
    if (!matches.length) continue;
    const fragment = document.createDocumentFragment();
    let offset = 0;
    for (const match of matches) {
      fragment.append(value.slice(offset, match.start));
      const link = document.createElement("a");
      link.href = match.href;
      link.dataset.mailAutolink = "";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = match.value;
      fragment.append(link);
      offset = match.end;
    }
    fragment.append(value.slice(offset));
    text.replaceWith(fragment);
  }
}
