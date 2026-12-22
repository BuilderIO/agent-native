// This runs inside the pinned page, outside the launcher's React tree.
export function editorDialog(title: string, hint: string) {
  const dialog = document.createElement("dialog");
  dialog.className = "an-report";
  const scheme = document.body.getAttribute("theme-mode");
  if (scheme === "light" || scheme === "dark")
    dialog.style.colorScheme = scheme;
  dialog.setAttribute("aria-label", title);
  dialog.innerHTML = `<header><strong></strong><button aria-label="Close">×</button></header><p></p><section></section><footer></footer>`;
  const heading = dialog.querySelector("strong");
  const description = dialog.querySelector("p");
  const close = dialog.querySelector("button");
  const content = dialog.querySelector("section");
  const footer = dialog.querySelector("footer");
  if (!heading || !description || !close || !content || !footer)
    throw new Error("Incomplete editor dialog");
  heading.textContent = title;
  description.textContent = hint;
  close.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();

  const action = (label: string, run: () => void) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.onclick = run;
    footer.append(button);
    return button;
  };
  return { dialog, content, footer, action };
}

export const editorStyle = `
dialog.an-report {
 color-scheme: light dark; color:CanvasText; background:Canvas; margin:auto; padding:22px 24px; border:1px solid color-mix(in srgb,CanvasText 16%,transparent);
 border-radius:14px; width:min(490px,92vw); max-height:85vh; overflow:auto; box-sizing:border-box;
 font:14px/1.45 system-ui,sans-serif; box-shadow:0 18px 60px #0003; text-align:left;
}
dialog.an-report::backdrop {background:#11182740}
.an-report header,.an-report footer,.an-report .pair {display:flex;align-items:center;gap:10px;justify-content:space-between;height:auto;background:transparent;position:static}
.an-report header strong{font:650 19px system-ui,sans-serif;letter-spacing:-.4px}
.an-report p{margin:6px 0 18px;color:color-mix(in srgb,CanvasText 74%,Canvas);font-size:14px}
.an-report button,.an-report select,.an-report input {color:inherit;background:transparent;box-sizing:border-box;cursor:pointer;border:1px solid color-mix(in srgb,CanvasText 20%,Canvas);border-radius:7px;padding:8px 12px;font:inherit;line-height:1.4;min-width:0}
.an-report header button {border:0;font-size:22px;line-height:24px;padding:0 5px}
.an-report select,.an-report input {width:100%;background:Canvas}
.an-report input {cursor:text}
.an-report pre,.an-report .results {background:color-mix(in srgb,CanvasText 6%,Canvas);border-radius:9px;margin:14px 0 0;padding:14px;white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.6 ui-monospace,monospace;color:inherit;max-height:38vh;overflow:auto}
.an-report footer{margin-top:18px;justify-content:flex-end}
.an-report footer:empty{display:none}
.an-report footer button:last-child{background:var(--an-accent,#2259cb);color:white;border-color:transparent;font-weight:600}
.an-report button:disabled{opacity:.5;cursor:default}
.an-report button:hover:not(:disabled){filter:brightness(.9);box-shadow:inset 0 0 0 100px #8882}
.an-report .result {display:block;width:100%;margin:6px 0;text-align:left;overflow-wrap:anywhere}
`;
