import type { LocalWebMod } from "./types.ts";

export function memoParts(markdown: string, carry: boolean) {
  const tasks: string[] = [];
  const sections: string[][] = [];
  const open: number[] = [];
  let fence = "";
  for (const line of markdown.split(/\r?\n/)) {
    const marker = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker?.[1]?.startsWith(fence) && !marker[2]?.trim()) fence = "";
    } else if (
      marker?.[1] &&
      !(marker[1][0] === "`" && marker[2]?.includes("`"))
    ) {
      fence = marker[1];
    } else {
      if (!carry && /^ {0,3}#{1,6}(?:\s|$)/.test(line)) sections.push([]);
      if (carry && /^\s*(?:[-*+]|\d+[.)])\s+\[ \]\s+\S/.test(line)) {
        // Nest under the nearest carried parent only, so a subtask of a finished item moves up.
        const indent = line.length - line.trimStart().length;
        while ((open.at(-1) ?? -1) >= indent) open.pop();
        tasks.push("    ".repeat(open.length) + line.trimStart());
        open.push(indent);
      }
    }
    sections.at(-1)?.push(line);
  }
  return carry
    ? tasks.length
      ? [tasks.join("\n")]
      : []
    : sections.map((lines) => lines.join("\n").trimEnd());
}

// The gateway serves this function in the pinned Memos page, outside Electron's module scope.
function installMemoAction(id: string, name: string, parts: typeof memoParts) {
  const carry = id === "carry-unfinished";
  async function request(path: string, content?: string) {
    const result = await window.fetch(
      content === undefined ? "/api" + path : "/api/memos",
      {
        headers: {
          Authorization: "Bearer " + localStorage.getItem("memos_access_token"),
          "Content-Type": "application/json",
        },
        ...(content === undefined
          ? {}
          : {
              method: "POST",
              body: JSON.stringify({
                content,
                visibility: "PRIVATE",
                relations: [
                  { type: "REFERENCE", relatedMemo: { name: path.slice(1) } },
                ],
              }),
            }),
      },
    );
    if (!result.ok) throw new Error(result.statusText);
    return result.json();
  }

  async function open(path: string) {
    const dialog = document.createElement("dialog");
    dialog.style.margin = "auto";
    dialog.className =
      "w-full max-w-lg rounded-mu-lg bg-mu-surface text-mu-text border border-mu-line shadow-lg p-5";
    dialog.setAttribute("aria-label", name);
    dialog.innerHTML = `
      <h2 class="font-semibold"></h2>
      <p role="status" class="mu-caption text-mu-text-secondary mt-1">Loading…</p>
      <div class="flex flex-col gap-2 overflow-auto my-4" style="max-height:55vh"></div>
      <footer class="flex items-center justify-end gap-2">
        <button class="mu-button mu-button-ghost mu-base mu-s-md mu-focus">Cancel</button>
        <button class="mu-button mu-button-primary mu-base mu-s-md mu-focus" hidden></button>
      </footer>`;
    const title = dialog.querySelector("h2");
    const status = dialog.querySelector("p");
    const list = dialog.querySelector("div");
    const cancel = dialog.querySelector("button");
    const save = dialog.querySelector<HTMLButtonElement>("button[hidden]");
    if (!title || !status || !list || !cancel || !save)
      throw new Error("Incomplete memo dialog");
    title.textContent = name;
    cancel.onclick = () => dialog.close();
    dialog.onclose = () => dialog.remove();
    dialog.oncancel = (event) => {
      if (cancel.disabled) event.preventDefault();
    };
    document.body.append(dialog);
    dialog.showModal();
    try {
      const { content } = await request(path);
      if (!dialog.open) return;
      const drafts = parts(content, carry);
      if (!drafts.length) {
        status.textContent = carry
          ? "No unfinished tasks in this memo."
          : "No Markdown headings in this memo.";
        cancel.textContent = "Close";
        return;
      }
      status.textContent = "New memos are private and link to the original.";

      const fields = drafts.map((draft) => {
        const field = document.createElement("textarea");
        field.className =
          "w-full shrink-0 rounded-mu-md border border-mu-line p-3 text-sm bg-mu-surface mu-focus";
        field.value = draft;
        field.readOnly = !carry;
        field.rows = Math.min(12, field.value.split("\n").length + 1);
        field.setAttribute(
          "aria-label",
          carry ? "New memo" : (draft.split("\n")[0] ?? draft),
        );
        list.append(field);
        return field;
      });
      save.hidden = false;
      save.textContent =
        drafts.length === 1
          ? "Create memo"
          : "Create " + drafts.length + " memos";
      if (carry && fields[0]) {
        const draft = fields[0];
        draft.oninput = () => {
          save.disabled = !draft.value.trim();
        };
        draft.focus();
      }
      save.onclick = async () => {
        cancel.disabled = save.disabled = true;
        try {
          while (fields[0]) {
            const field = fields[0];
            field.readOnly = true;
            await request(path, field.value);
            field.remove();
            fields.shift();
          }
          dialog.close();
        } catch {
          status.textContent =
            "Could not save. Try again to create the remaining memos.";
          save.textContent = "Try again";
          if (carry && fields[0]) fields[0].readOnly = false;
          cancel.disabled = save.disabled = false;
        }
      };
    } catch {
      status.textContent = "Could not load this memo. Reopen it and try again.";
    }
  }

  function add(menu: Element) {
    const edit = menu
      .querySelector(".lucide-pen-line")
      ?.closest<HTMLElement>('[role="menuitem"]');
    if (!edit || menu.querySelector("[data-action=" + id + "]")) return;
    const path =
      menu.querySelector("a[href^='/memos/']")?.getAttribute("href") ??
      location.pathname;
    if (!/^\/memos\/[\w-]+$/.test(path)) return;
    const item = document.createElement("button");
    item.type = "button";
    item.style.width = "100%";
    item.className = edit.className;
    item.dataset.action = id;
    item.setAttribute("role", "menuitem");
    item.innerHTML = `<span class="mu-option-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${carry ? "M3 6l2 2 4-4M13 6h8M3 17h16m-5-5 5 5-5 5" : "M4 4v6m6-6v6M4 7h6m5 0h5M4 15h16M4 20h11"}"/></svg></span><span class="mu-menu-label"></span>`;
    if (item.lastElementChild) item.lastElementChild.textContent = name;
    item.onfocus = () => item.setAttribute("data-highlighted", "");
    item.onblur = () => item.removeAttribute("data-highlighted");
    item.onpointermove = () => item.focus();
    item.onclick = () => {
      edit.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
      void open(path);
    };
    const previous = carry
      ? edit
      : (menu.querySelector("[data-action=carry-unfinished]") ?? edit);
    previous.after(item);
    // Base UI registers only React children in its arrow-key navigation.
    menu.addEventListener(
      "keydown",
      (event) => {
        if (
          !(event instanceof KeyboardEvent) ||
          !(event.target instanceof HTMLElement)
        )
          return;
        const next =
          event.key === "ArrowDown"
            ? event.target.nextElementSibling
            : event.key === "ArrowUp"
              ? event.target.previousElementSibling
              : null;
        if (
          !(next instanceof HTMLElement) ||
          !(event.target === item || next === item)
        )
          return;
        if (next.getAttribute("role") !== "menuitem") return;
        event.preventDefault();
        event.stopPropagation();
        next.focus();
      },
      true,
    );
  }
  new MutationObserver((records) => {
    for (const record of records)
      for (const node of Array.from(record.addedNodes)) {
        if (
          !(node instanceof HTMLElement) ||
          !node.hasAttribute("data-base-ui-portal")
        )
          continue;
        const menu = node.querySelector('[role="menu"]');
        if (menu) add(menu);
      }
  }).observe(document.body, { childList: true });
}

export function memoAction(
  id: string,
  name: string,
  description: string,
): LocalWebMod {
  return {
    id,
    name,
    description,
    script: `(${installMemoAction})(${JSON.stringify(id)},${JSON.stringify(name)},${memoParts});`,
  };
}

export const memosMods: readonly LocalWebMod[] = [
  memoAction(
    "carry-unfinished",
    "Carry unfinished",
    "Copy unchecked tasks into a new memo linked to the original.",
  ),
  memoAction(
    "split-headings",
    "Split headings",
    "Review and create a linked memo for each Markdown heading.",
  ),
];
