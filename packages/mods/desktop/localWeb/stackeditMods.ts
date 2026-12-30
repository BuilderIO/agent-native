import { editorDialog, editorStyle } from "./editorDialog.ts";
import type { LocalWebMod } from "./types.ts";

// Only rectangular spreadsheet selections qualify. Leave prose, indented code and malformed rows alone.
export function markdownTable(text: string) {
  if (!text.includes("\t") || !/[\n\r]/.test(text) || text.length > 1_000_000)
    return;
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  const input = text.replace(/\r\n?/g, "\n").replace(/\n$/, "");
  for (let i = 0; i <= input.length; i++) {
    const c = input[i] ?? "\n";
    if (quoted) {
      if (c !== '"') cell += c;
      else if (input[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (
        i + 1 === input.length ||
        input[i + 1] === "\t" ||
        input[i + 1] === "\n"
      )
        quoted = false;
      else return;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === "\t" || c === "\n") {
      row.push(cell);
      cell = "";
      if (c === "\n") {
        rows.push(row);
        row = [];
      }
    } else cell += c;
  }
  const n = rows[0]?.length ?? 0;
  if (
    quoted ||
    rows.length < 2 ||
    n < 2 ||
    rows.some((r) => r.length !== n) ||
    rows[0]?.every((v) => !v.trim())
  )
    return;
  const escape = (value: string) =>
    value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/[\\|`*_~[\]$]/g, "\\$&")
      .replace(/\n/g, "<br>")
      .replace(/\t/g, " ");
  const output = rows.map((r) => "| " + r.map(escape).join(" | ") + " |");
  output.splice(1, 0, "| " + "--- | ".repeat(n).trim());
  return output.join("\n");
}

interface Markdown {
  editorElt: HTMLElement;
  previewElt: HTMLElement;
  getEditorOffset: (n: number) => number | null;
  clEditor: {
    getContent: () => string;
    selectionMgr: {
      selectionStart: number;
      selectionEnd: number;
      updateCursorCoordinates: (scroll: boolean) => void;
    };
    replace: (start: number, end: number, text: string) => void;
    setSelection: (start: number, end: number) => void;
    focus: () => void;
  };
}
interface MarkdownWindow extends Window {
  anMarkdown?: Markdown;
}

function paste(win: MarkdownWindow, convert: typeof markdownTable) {
  document.addEventListener(
    "paste",
    (e) => {
      const svc = win.anMarkdown;
      if (
        !svc?.editorElt.contains(e.target as Node) ||
        e.defaultPrevented ||
        !e.clipboardData ||
        e.clipboardData.files.length
      )
        return;
      const table = convert(e.clipboardData.getData("text/plain"));
      if (!table) return;
      const editor = svc.clEditor;
      const { selectionStart, selectionEnd } = editor.selectionMgr;
      const start = Math.min(selectionStart, selectionEnd),
        end = Math.max(selectionStart, selectionEnd);
      const before = editor.getContent().slice(0, start),
        after = editor.getContent().slice(end);
      if (
        /^(?: {4}|\t)/.test(before.split("\n").at(-1) ?? "") ||
        (before.match(/^ {0,3}(?:```|~~~)/gm)?.length ?? 0) % 2
      )
        return;
      e.preventDefault();
      e.stopImmediatePropagation();
      editor.replace(
        start,
        end,
        (before && !before.endsWith("\n") ? "\n\n" : "") +
          table +
          (after.startsWith("\n") ? "" : "\n"),
      );
    },
    true,
  );
}

function brokenAnchors(preview: HTMLElement) {
  const ids = new Set([...preview.querySelectorAll("[id]")].map((el) => el.id));
  return [
    ...preview.querySelectorAll<HTMLAnchorElement>("a[href^='#']"),
  ].flatMap((link) => {
    const hash = link.getAttribute("href")?.slice(1);
    if (!hash) return [];
    let id = hash;
    try {
      id = decodeURIComponent(hash);
    } catch {
      id = hash;
    }
    return ids.has(id) ? [] : [{ link, hash }];
  });
}

function check(
  win: MarkdownWindow,
  open: typeof editorDialog,
  find: typeof brokenAnchors,
) {
  const run = () => {
    const svc = win.anMarkdown;
    if (!svc?.previewElt) return;
    const preview = svc.previewElt;
    const missing = find(preview);
    const { dialog, content } = open(
      "Check anchors",
      missing.length
        ? "Choose a broken link to jump to its place in the Markdown."
        : "Every local heading link has a destination.",
    );
    dialog.style.colorScheme = document.body.classList.contains("dark")
      ? "dark"
      : "light";
    for (const { link, hash } of missing) {
      const button = document.createElement("button");
      button.className = "result";
      button.textContent = (link.textContent || "Link") + "   #" + hash;
      button.onclick = () => {
        if (!preview.contains(link)) {
          dialog.close();
          return;
        }
        const range = document.createRange();
        range.selectNodeContents(preview);
        range.setEndBefore(link);
        const offset = svc.getEditorOffset(range.toString().length);
        if (offset === null) {
          button.textContent = "The preview is updating. Try again.";
          return;
        }
        const editor = svc.clEditor;
        const text = editor.getContent();
        const at = text.indexOf("#" + hash, offset);
        const start =
          at >= offset && at <= offset + link.textContent.length + 8
            ? at
            : offset;
        dialog.close();
        editor.focus();
        editor.setSelection(
          start,
          start + (start === at ? hash.length + 1 : link.textContent.length),
        );
        editor.selectionMgr.updateCursorCoordinates(true);
      };
      content.append(button);
    }
  };
  document.addEventListener("contextmenu", (e) => {
    const anchor = (e.target as Element).closest("a[href^='#']");
    if (!anchor || !win.anMarkdown?.previewElt.contains(anchor)) return;
    e.preventDefault();
    const menu = document.createElement("button");
    menu.type = "button";
    menu.textContent = "Check anchors";
    menu.popover = "manual";
    menu.style.cssText =
      "position:fixed;margin:0;padding:9px 16px;background:Canvas;color:CanvasText;border-radius:6px;border:1px solid #8886;box-shadow:0 5px 20px #0002;cursor:pointer";
    menu.style.left = Math.max(0, Math.min(e.clientX, innerWidth - 165)) + "px";
    menu.style.top = Math.max(0, Math.min(e.clientY, innerHeight - 54)) + "px";
    menu.onclick = () => {
      menu.hidePopover();
      run();
    };
    const events = new AbortController();
    document.addEventListener(
      "pointerdown",
      (event) => {
        if (!menu.contains(event.target as Node)) menu.hidePopover();
      },
      { capture: true, signal: events.signal },
    );
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          menu.hidePopover();
        }
      },
      { signal: events.signal },
    );
    menu.ontoggle = () => {
      if (!menu.matches(":popover-open")) {
        events.abort();
        menu.remove();
      }
    };
    document.body.append(menu);
    menu.showPopover();
    menu.focus();
  });
  document.addEventListener("keydown", (e) => {
    if (
      (e.ctrlKey || e.metaKey) &&
      e.altKey &&
      e.code === "KeyK" &&
      !e.repeat &&
      !document.querySelector("dialog.an-report")
    ) {
      e.preventDefault();
      run();
    }
  });
}

export const mods: readonly LocalWebMod[] = [
  {
    id: "paste-table",
    name: "Paste table",
    description:
      "Paste a range of spreadsheet cells into the editor to make a Markdown table.",
    script: `(${paste})(window,${markdownTable});`,
  },
  {
    id: "check-anchors",
    name: "Check anchors",
    description:
      "Right-click a heading link in the preview to find broken links and jump to their Markdown.",
    style: editorStyle,
    script: `(${check})(window,${editorDialog},${brokenAnchors});`,
  },
];
