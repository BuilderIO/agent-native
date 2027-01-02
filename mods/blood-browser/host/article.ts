import { requiredElement } from "./dom";
type Bridge = {
  compose: (
    series: string,
    title: string,
    body: string,
  ) => Promise<{ markdown: string; png: string } | { error: string } | null>;
  exportArticle: (op: string) => Promise<string>;
};
export function editor(guide: Bridge) {
  const box = requiredElement<HTMLDialogElement>(document, "#article");
  const fields = requiredElement(box, "form");
  const text = requiredElement(box, "pre");
  const img = requiredElement(box, "img");
  const info = requiredElement(box, "output");
  const buttons = box.querySelectorAll<HTMLButtonElement>("button[data-op]");
  let revision = 0;
  function clear() {
    revision++;
    img.hidden = true;
    img.removeAttribute("src");
    text.textContent = "";
    buttons.forEach((b) => (b.disabled = true));
    info.textContent = "Render to update the page.";
  }
  async function compose() {
    clear();
    const id = revision;
    info.textContent = "Rendering with Blood…";
    const data = new FormData(fields);
    const result = await guide
      .compose(
        String(data.get("series")),
        String(data.get("title")),
        String(data.get("body")),
      )
      .catch(() => ({ error: "Could not reach the article renderer." }));
    if (revision !== id) return;
    if (!result || "error" in result) {
      info.textContent = result?.error ?? "Rendering canceled.";
      return;
    }
    img.src = "data:image/png;base64," + result.png;
    img.hidden = false;
    text.textContent = result.markdown;
    buttons.forEach((b) => (b.disabled = false));
    info.textContent = "Rendered by Blood Browser 0.1.14";
  }
  fields.oninput = clear;
  fields.onsubmit = (e) => {
    e.preventDefault();
    void compose();
  };
  requiredElement<HTMLButtonElement>(box, ".dismiss").onclick = () =>
    box.close();
  for (const button of buttons)
    button.onclick = async () => {
      const id = revision;
      const op = button.dataset.op;
      if (!op) throw new Error("Missing export action");
      const result = await guide.exportArticle(op);
      if (id === revision) info.textContent = result;
    };
  const open = () => {
    if (!box.open) {
      box.showModal();
      if (!img.hasAttribute("src")) void compose();
    }
  };
  window.addEventListener("blood-article", open);
  return { open };
}
