import { messageShadowRoots } from "./message-shadowbox";

export function messageShadowMarkup(scope: ParentNode): string {
  return messageShadowRoots(scope)
    .map((root) => root.innerHTML)
    .join("");
}

export function messageShadowDocument(scope: ParentNode): Document {
  const content =
    messageShadowRoots(scope)[0]?.querySelector(".mail-shadow-html")
      ?.innerHTML ?? "";
  const doc = new DOMParser().parseFromString(content, "text/html");
  const wrapper = doc.body.querySelector(":scope > .mail-shadow-body");
  if (wrapper) {
    for (const attribute of Array.from(wrapper.attributes))
      doc.body.setAttribute(attribute.name, attribute.value);
    doc.body.classList.remove("mail-shadow-body");
    if (!doc.body.classList.length) doc.body.removeAttribute("class");
    wrapper.replaceWith(...Array.from(wrapper.childNodes));
  }
  return doc;
}
