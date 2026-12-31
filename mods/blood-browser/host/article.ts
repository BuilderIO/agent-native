type Bridge = {
  compose: (
    series: string,
    title: string,
    body: string,
  ) => Promise<{ markdown: string; png: string } | null>;
  exportArticle: (op: string) => Promise<string>;
};
export function editor(guide: Bridge) {
  const box = document.querySelector<HTMLDialogElement>("#article")!;
  const fields = box.querySelector("form")!;
  const text = box.querySelector("pre")!;
  const img = box.querySelector("img")!;
  const info = box.querySelector("output")!;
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
    const result = await guide.compose(
      String(data.get("series")),
      String(data.get("title")),
      String(data.get("body")),
    );
    if (revision !== id) return;
    if (!result) {
      info.textContent = "Could not render. Use plain text and up to 20 lines.";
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
  box.querySelector<HTMLButtonElement>(".dismiss")!.onclick = () => box.close();
  for (const button of buttons)
    button.onclick = async () => {
      const id = revision;
      const result = await guide.exportArticle(button.dataset.op!);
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
