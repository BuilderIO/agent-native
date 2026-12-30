export const inlinePromptStyle = `
.an-code-prompt {
  position: fixed;
  z-index: 2500;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto auto;
  & small { font-size: 12px; color: var(--vscode-descriptionForeground); }
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  padding: 10px 12px;
  background: var(--vscode-editorWidget-background);
  color: var(--vscode-editorWidget-foreground, var(--vscode-foreground));
  border: 1px solid var(--an-hairline-strong);
  border-radius: 12px;
  box-shadow: var(--an-shadow-menu);
  font: 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;

  & input {
    grid-column: 1 / -1;
    background: transparent;
    border: none;
    outline: none !important;
    color: inherit;
    font: inherit;
    font-size: 14px;
    padding: 3px 1px;
    min-width: 0;
  }
  & input::placeholder { color: var(--vscode-descriptionForeground); }
  & span {
    justify-self: start;
    max-width: 100%;
    box-sizing: border-box;
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
    border: 1px solid var(--an-hairline);
    background: var(--an-surface-pill);
    border-radius: 6px;
    padding: 3px 7px;
    font-size: 12px;
  }
  & button {
    cursor: pointer;
    padding: 4px 8px;
    background: transparent;
    color: var(--vscode-descriptionForeground);
    font: inherit;
    font-size: 12px;
    border: none;
    border-radius: 6px;
  }
  & button[type=submit] {
    font-weight: 550;
    background: var(--vscode-foreground);
    color: var(--vscode-editor-background);
  }
  & button:disabled { opacity: 0.55; cursor: default; }
  & button:not(:disabled):hover { background: var(--vscode-button-hoverBackground); color: var(--vscode-button-foreground); }
  & [role=alert] { grid-column: 1 / -1; color: var(--vscode-errorForeground); }
}
`;

// Monaco exposes the active selection through Chromium EditContext, or its accessibility
// textarea. Read only that range, never the clipboard or the surrounding file.
export const inlinePromptScript = String.raw`
(() => {
  let replay = false;
  window.addEventListener("keydown", (event) => {
    if (replay || event.defaultPrevented || event.repeat || event.isComposing ||
        !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey ||
        event.code !== "KeyK") return;
    const target = event.target;
    const editor = target.closest?.(".part.editor .editor-instance .monaco-editor[data-uri]");
    if (!editor || !target.matches(".native-edit-context, textarea.inputarea")) return;
    const context = target.editContext ?? target;
    const text = context.text ?? context.value;
    const code = text?.slice(context.selectionStart, context.selectionEnd);
    if (!code?.trim()) return;
    const highlight = editor.querySelector(".selected-text");
    if (!highlight) return;
    const top = highlight.getBoundingClientRect().top;
    const number = Array.from(editor.querySelectorAll(".line-numbers")).find(
      line => Math.abs(line.getBoundingClientRect().top - top) < 1
    );
    const start = Number(number?.textContent);
    if (!Number.isInteger(start) || start < 1) return;
    const end = start + code.replace(/\n$/, "").split("\n").length - 1;
    let file;
    try { file = decodeURIComponent(new URL(editor.dataset.uri).pathname.split("/").pop()); }
    catch { return; }
    if (!file || /[\\/\r\n]/.test(file)) return;
    const location = file + ":" + start + (end === start ? "" : "-" + end);
    const bounds = editor.getBoundingClientRect();
    const workbench = editor.closest(".monaco-workbench");
    event.preventDefault();
    event.stopImmediatePropagation();
    const form = document.createElement("form");
    form.className = "an-code-prompt";
    const input = document.createElement("input");
    input.placeholder = "Ask about this selection…";
    input.setAttribute("aria-label", input.placeholder);
    input.autocomplete = "off";
    const chip = document.createElement("span");
    chip.textContent = "@" + location;
    chip.title = location;
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Esc";
    const submit = document.createElement("button");
    submit.type = "submit";
    submit.textContent = "Submit ↵";
    submit.title = "Submit for review in Agents";
    submit.disabled = true;
    const error = document.createElement("div");
    error.setAttribute("role", "alert");
    error.hidden = true;
    const next = document.createElement("small");
    next.textContent = "Review in Agents";
    form.append(input, chip, next, cancel, submit, error);
    workbench.append(form);
    const width = Math.min(540, Math.max(240, bounds.width - 24), innerWidth - 24);
    next.hidden = width < 410;
    form.style.width = width + "px";
    const left = Math.min(highlight.getBoundingClientRect().left, bounds.right - width - 12);
    form.style.left = Math.min(innerWidth - width - 12, Math.max(bounds.left + 12, left)) + "px";
    const above = top - form.offsetHeight - 8;
    const bottom = Math.max(...Array.from(editor.querySelectorAll(".selected-text"), node => node.getBoundingClientRect().bottom));
    form.style.top = (above >= bounds.top ? above : Math.min(bottom + 8, bounds.bottom - form.offsetHeight - 4)) + "px";
    const controller = new AbortController();
    const options = { signal: controller.signal, capture: true };
    function dismiss(restore) {
      controller.abort();
      form.remove();
      if (restore) target.focus({preventScroll:true});
    }
    cancel.onclick = () => dismiss(true);
    window.addEventListener("pointerdown", e => {
      if (!form.contains(e.target)) dismiss(false);
    }, options);
    window.addEventListener("resize", () => dismiss(true), options);
    window.addEventListener("wheel", () => dismiss(true), options);
    form.onfocusout = e => {
      if (e.relatedTarget && !form.contains(e.relatedTarget)) dismiss(false);
    };
    form.onkeydown = e => {
      e.stopPropagation();
      if (e.isComposing) return;
      if (e.key === "Escape") {
        e.preventDefault();
        dismiss(true);
      } else if (!input.value && (e.metaKey || e.ctrlKey) && !["Meta","Control","Shift","Alt"].includes(e.key)) {
        // Hand a multi-key shortcut back to the native chord resolver.
        e.preventDefault();
        dismiss(true);
        replay = true;
        try {
          for (const key of [event, e]) target.dispatchEvent(new KeyboardEvent("keydown", key));
        } finally { replay = false; }
      }
    };
    input.oninput = () => { submit.disabled = !input.value.trim(); error.hidden = true; };
    form.onsubmit = async e => {
      e.preventDefault();
      const question = input.value.trim();
      if (!question || submit.disabled) return;
      const body = JSON.stringify({ location, code, question });
      if (body.length > 7400) {
        error.textContent = "Shorten the selection or question.";
        error.hidden = false;
        return;
      }
      input.readOnly = submit.disabled = true;
      try {
        const result = await fetch("/__local-web/code-draft", {
          method: "POST", headers: { "Content-Type": "application/json" }, body, signal: controller.signal
        });
        if (!result.ok) throw new Error();
        dismiss(true);
      } catch {
        error.textContent = "Could not open chat. Try again.";
        error.hidden = input.readOnly = submit.disabled = false;
      }
    };
    input.focus({preventScroll:true});
  }, true);
})();
`;
