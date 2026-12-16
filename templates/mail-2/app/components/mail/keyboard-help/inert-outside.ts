export function inertOutside(
  overlay: Element,
  keep: ReadonlyArray<Element | null> = [],
): () => void {
  const changed: Element[] = [];
  for (
    let node = overlay;
    node !== node.ownerDocument.body && node.parentElement;
    node = node.parentElement
  ) {
    for (const sibling of Array.from(node.parentElement.children)) {
      if (
        sibling === node ||
        keep.includes(sibling) ||
        sibling.hasAttribute("inert")
      )
        continue;
      sibling.setAttribute("inert", "");
      changed.push(sibling);
    }
  }
  return () => {
    for (const element of changed.splice(0)) element.removeAttribute("inert");
  };
}
