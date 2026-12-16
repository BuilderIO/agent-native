const ORDINARY_WHITESPACE = /^[\t\n\r ]*$/;

function isPlainWrapper(node: Node): node is HTMLElement {
  if (!(node instanceof HTMLElement) || !node.matches("div,p")) return false;
  return Array.from(node.attributes).every(
    (attribute) => attribute.name === "class" && attribute.value.trim() === "",
  );
}

function isEmptySignature(node: HTMLElement): boolean {
  return (
    node.matches("div.gmail_signature") &&
    Array.from(node.attributes).every(
      (attribute) =>
        attribute.name === "class" && attribute.value === "gmail_signature",
    )
  );
}

function isPadding(node: Node): boolean {
  if (node.nodeType === Node.COMMENT_NODE) return true;
  if (node.nodeType === Node.TEXT_NODE)
    return ORDINARY_WHITESPACE.test(node.textContent ?? "");
  if (!(node instanceof HTMLElement)) return false;
  if (node.tagName === "BR") return node.attributes.length === 0;
  if (!isPlainWrapper(node) && !isEmptySignature(node)) return false;
  return Array.from(node.childNodes).every(isPadding);
}

function trimEnd(container: ParentNode): void {
  let node = container.lastChild;
  while (node) {
    if (isPadding(node)) {
      container.removeChild(node);
      node = container.lastChild;
      continue;
    }
    if (isPlainWrapper(node)) {
      trimEnd(node);
      if (isPadding(node)) {
        container.removeChild(node);
        node = container.lastChild;
        continue;
      }
    }
    break;
  }
}

/** Find a terminal disclosure without entering its contents or unknown markup. */
function terminalQuotePath(container: ParentNode): Node[] | null {
  const last = container.lastChild;
  if (last instanceof HTMLElement && last.matches("details[data-mail-quote]"))
    return [last];
  if (!last || !isPlainWrapper(last)) return null;
  const nested = terminalQuotePath(last);
  return nested ? [last, ...nested] : null;
}

/**
 * Remove empty trailing padding from an ordinary, normalized message fragment.
 * Callers keep designed HTML out of this helper. Leading/interior blanks,
 * attributed wrappers and disclosure contents remain untouched.
 */
export function trimNormalizedMessagePadding(root: DocumentFragment): void {
  trimEnd(root);
  for (const branch of terminalQuotePath(root) ?? []) {
    while (branch.previousSibling && isPadding(branch.previousSibling))
      branch.previousSibling.parentNode?.removeChild(branch.previousSibling);
    const previous = branch.previousSibling;
    if (previous && isPlainWrapper(previous)) trimEnd(previous);
  }
}

export function compactMessageBlankLines(root: ParentNode): void {
  root.querySelectorAll("p, div").forEach((element) => {
    if (element.closest("table, pre, code, details, [contenteditable]")) return;
    const blank = (node: Element) =>
      node.matches("p, div") &&
      !node.textContent.trim() &&
      !node.querySelector(":not(br, span, b, strong, i, em, font, o\\:p)") &&
      !node.matches("[id], [align]") &&
      !node.querySelector("[id]");
    if (!blank(element)) return;
    if (
      element.previousElementSibling?.hasAttribute("data-mail-blank-line") &&
      !element.previousSibling?.textContent?.trim()
    ) {
      element.remove();
      return;
    }
    element.setAttribute("data-mail-blank-line", "");
  });
}
