import { icon, type Icon } from "./icons";

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = "",
  text = "",
) {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  return node;
}
export function button(
  name: string,
  glyph: Icon | undefined,
  run: (event: MouseEvent) => void,
  cls = "",
) {
  const node = el("button", cls);
  node.type = "button";
  node.title = name;
  node.setAttribute("aria-label", name);
  if (glyph) node.append(icon(glyph));
  node.onclick = run;
  return node;
}
export function mark(url: string) {
  const page = url.replace("blood://", "");
  const glyph: Icon =
    page === "garden"
      ? "leaf"
      : page === "studio"
        ? "palette"
        : page === "notes"
          ? "note"
          : "planet";
  const badge = el("span", "a-mark");
  badge.dataset.page = page;
  badge.append(icon(glyph));
  return badge;
}
export type Choice = {
  title: string;
  glyph?: Icon;
  url?: string;
  hint?: string;
  run: () => void;
};
export function dialogs(frame: HTMLElement, online: boolean) {
  const dialog = el("dialog", "a-dialog");
  frame.append(dialog);
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
  function open(label: string, anchor?: DOMRect) {
    if (dialog.open) dialog.close();
    const surface = el("div", "a-surface");
    dialog.replaceChildren(surface);
    dialog.setAttribute("aria-label", label);
    dialog.classList.toggle("a-menu", !!anchor);
    dialog.style.removeProperty("top");
    dialog.style.removeProperty("left");
    dialog.onkeydown = null;
    dialog.showModal();
    if (anchor) {
      dialog.style.left =
        Math.max(
          5,
          Math.min(anchor.left, innerWidth - dialog.offsetWidth - 6),
        ) + "px";
      dialog.style.top = anchor.bottom + "px";
    }
    return surface;
  }
  function menu(label: string, items: Choice[], anchor: DOMRect) {
    const body = open(label, anchor);
    body.setAttribute("role", "menu");
    for (const item of items) {
      const b = button(
        item.title,
        item.glyph,
        () => {
          dialog.close();
          item.run();
        },
        "a-choice",
      );
      b.append(el("span", "a-label", item.title), el("kbd", "", item.hint));
      b.setAttribute("role", "menuitem");
      body.append(b);
    }
    dialog.style.top =
      Math.max(
        5,
        Math.min(anchor.bottom, innerHeight - dialog.offsetHeight - 6),
      ) + "px";
    body.querySelector("button")?.focus({ preventScroll: true });
    dialog.onkeydown = (e) => {
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
      e.preventDefault();
      const buttons = Array.from(body.querySelectorAll("button"));
      const index = buttons.findIndex((b) => b === document.activeElement);
      buttons[
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? buttons.length - 1
            : (index + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) %
              buttons.length
      ]?.focus();
    };
  }
  function search(
    label: string,
    initial: string,
    options: (text: string) => Choice[],
    submit?: (value: string) => void,
  ) {
    const body = open(label);
    const header = el("div", "a-input");
    const input = el("input");
    input.placeholder = label;
    input.setAttribute("aria-label", label);
    input.autocomplete = "off";
    input.spellcheck = false;
    input.value = initial;
    if (submit || !online) input.maxLength = submit ? 48 : 256;
    header.append(icon(submit ? "edit" : "search"), input);
    const list = el("div", "a-list");
    list.setAttribute("role", "listbox");
    list.id = "arc-results";
    body.append(header, list);
    if (!submit) {
      input.setAttribute("role", "combobox");
      input.setAttribute("aria-controls", list.id);
      input.setAttribute("aria-expanded", "true");
    }
    let index = 0;
    function select(next: number) {
      const count = list.children.length;
      if (!count) return;
      list.children[index]?.setAttribute("aria-selected", "false");
      index = (next + count) % count;
      const current = list.children[index];
      current.setAttribute("aria-selected", "true");
      current.scrollIntoView({ block: "nearest" });
      input.setAttribute("aria-activedescendant", current.id);
    }
    function refresh() {
      list.replaceChildren();
      input.removeAttribute("aria-activedescendant");
      if (submit) return;
      const choices = options(input.value.trim());
      for (const [i, item] of choices.entries()) {
        const node = button(
          item.title,
          item.glyph,
          () => {
            dialog.close();
            item.run();
          },
          "a-choice",
        );
        node.id = "arc-choice-" + i;
        node.tabIndex = -1;
        node.setAttribute("role", "option");
        if (item.url) node.append(mark(item.url));
        node.append(
          el("span", "a-label", item.title),
          el("kbd", "", item.hint),
        );
        node.onmousemove = () => {
          if (index !== i) select(i);
        };
        list.append(node);
      }
      if (!choices.length)
        list.append(
          el(
            "div",
            "a-empty",
            online
              ? "No matches."
              : "No matches. Only built-in pages are available offline.",
          ),
        );
      else select(0);
    }
    input.oninput = refresh;
    input.onkeydown = (e) => {
      if (e.isComposing) return;
      if (e.key === "Enter") {
        e.preventDefault();
        if (submit) {
          if (input.value.trim()) {
            dialog.close();
            submit(input.value.trim());
          }
        } else {
          const item = list.children.item(index);
          if (item instanceof HTMLButtonElement) item.click();
        }
      }
      if (!submit && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        e.preventDefault();
        if (list.querySelector("button"))
          select(index + (e.key === "ArrowDown" ? 1 : -1));
      }
    };
    input.focus();
    input.select();
    refresh();
  }
  return {
    menu,
    search,
    dialog,
    rename: (label: string, name: string, save: (value: string) => void) =>
      search(label, name, () => [], save),
  };
}
