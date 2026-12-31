export function requiredElement<K extends keyof HTMLElementTagNameMap>(
  root: ParentNode,
  selector: K,
): HTMLElementTagNameMap[K];
export function requiredElement<T extends HTMLElement>(
  root: ParentNode,
  selector: string,
): T;
export function requiredElement(root: ParentNode, selector: string) {
  const element = root.querySelector<HTMLElement>(selector);
  if (!element) throw new Error("Missing browser control " + selector);
  return element;
}
