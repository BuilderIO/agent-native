import {
  el,
  button,
  input,
  favicon,
  icon,
  type Host,
  type State,
  type Entry,
  type Icon,
} from "./controls";
import { library } from "./library";

export function mount(root: HTMLElement, host: Host) {
  const shell = el("div", "cc-shell");
  const strip = el("div", "cc-strip");
  const tabs = el("div", "cc-tabs");
  tabs.setAttribute("role", "tablist");
  const tools = el("div", "cc-toolbar");
  const omni = el("div", "cc-omni");
  const address = input(
    host.online
      ? "Search local pages or enter a trusted HTTPS address"
      : "Search local pages or type an address",
  );
  address.autocomplete = "off";
  address.spellcheck = false;
  address.setAttribute("role", "combobox");
  address.setAttribute("aria-autocomplete", "list");
  address.setAttribute("aria-expanded", "false");
  const shelf = el("div", "cc-shelf");
  const marks = el("div", "cc-marks");
  const popup = el("div", "cc-popup");
  popup.popover = "auto";
  popup.id = "cc-choices";
  address.setAttribute("aria-controls", popup.id);
  const viewport = el("div", "cc-viewport");
  viewport.append(host.viewport);
  shell.append(strip, tools, shelf, viewport, popup);
  root.replaceChildren(shell);
  const lib = library(shell, host);
  const state = () => host.getState();
  const current = ({ tabs, activeId }: State = state()) => {
    const tab = tabs.find((tab) => tab.id === activeId);
    if (!tab) throw new Error("Missing active tab");
    return tab;
  };
  const mac = navigator.platform.includes("Mac");
  const mod = mac ? "⌘" : "Ctrl+";
  const shift = mac ? "⇧" : "Shift+";
  const barKey = "blood.chrome.bar";
  shelf.hidden = localStorage.getItem(barKey) === "hidden";
  function toggleBar() {
    shelf.hidden = !shelf.hidden;
    localStorage.setItem(barKey, shelf.hidden ? "hidden" : "visible");
  }
  const isOpen = () => popup.matches(":popover-open");
  function dismiss() {
    if (isOpen()) popup.hidePopover();
    address.setAttribute("aria-expanded", "false");
    address.removeAttribute("aria-activedescendant");
  }
  popup.addEventListener("beforetoggle", (e) => {
    if ((e as ToggleEvent).newState === "closed") {
      address.setAttribute("aria-expanded", "false");
      address.removeAttribute("aria-activedescendant");
    }
  });
  let anchor: HTMLElement | undefined;
  function show(at: HTMLElement, mode = "menu") {
    anchor = at;
    popup.className = "cc-popup cc-" + mode;
    popup.setAttribute(
      "role",
      mode === "matches" ? "listbox" : mode === "menu" ? "menu" : "region",
    );
    const rect = at.getBoundingClientRect();
    const top = rect.bottom + 3;
    popup.style.width = mode === "matches" ? rect.width + "px" : "";
    popup.style.maxHeight = Math.max(90, window.innerHeight - top - 10) + "px";
    if (!isOpen()) popup.showPopover();
    popup.style.top = top + "px";
    popup.style.left =
      Math.max(
        5,
        Math.min(rect.left, window.innerWidth - popup.offsetWidth - 5),
      ) + "px";
    if (mode === "matches") address.setAttribute("aria-expanded", "true");
    else
      popup.querySelector<HTMLElement>("input,button:not(:disabled)")?.focus();
  }
  function command(title: string, image: Icon, action: () => void, hint = "") {
    const b = button(
      title,
      () => {
        dismiss();
        action();
      },
      image,
      "cc-command",
    );
    b.setAttribute("role", "menuitem");
    b.append(el("span", "", title), el("small", "", hint));
    return b;
  }
  function menu(at: HTMLElement, ...options: HTMLElement[]) {
    dismiss();
    popup.replaceChildren(...options);
    show(at);
  }
  const newTab = () => {
    host.newTab();
    focusAddress();
    address.value = "";
  };
  strip.ondblclick = (e) => {
    if (e.target === strip) newTab();
  };
  const add = button("New tab", newTab, "plus");
  const find = button("Search tabs", tabSearch, "down");
  strip.append(tabs, add, find);
  const back = button("Back", () => host.back(), "back");
  const next = button("Forward", () => host.forward(), "forward");
  const reload = button("Reload", () => host.reload(), "refresh");
  const star = button("Bookmark this tab", () => lib.edit(current()), "star");
  const site = button("View page information", lib.info, "site");
  const menuButton = button(
    "More",
    () => {
      menu(
        menuButton,
        command("New tab", "plus", newTab, mod + "T"),
        command("Write article", "notes", () =>
          window.dispatchEvent(new Event("blood-article")),
        ),
        command(
          "Reopen closed tab",
          "undo",
          () => host.reopen(),
          shift + mod + "T",
        ),
        command("Search tabs", "tabs", tabSearch, shift + mod + "A"),
        el("hr"),
        command(
          "History",
          "history",
          () => lib.list("history"),
          mac ? "⌘Y" : "Ctrl+H",
        ),
        command(
          "Bookmark manager",
          "folder",
          () => lib.list("bookmarks"),
          mac ? "⌥⌘B" : "Ctrl+Shift+O",
        ),
        command(
          shelf.hidden ? "Show bookmarks bar" : "Hide bookmarks bar",
          shelf.hidden ? "star" : "check",
          toggleBar,
          shift + mod + "B",
        ),
        command("Import from Chrome", "import", lib.chooseFile),
        el("hr"),
        command(
          "Close tab",
          "x",
          () => host.close(state().activeId),
          mod + "W",
        ),
      );
    },
    "more",
  );
  omni.append(site, address, star);
  tools.append(back, next, reload, omni, menuButton);
  const all = button(
    "All Bookmarks",
    () => lib.list("bookmarks"),
    "folder",
    "cc-mark cc-all",
  );
  all.append(el("span", "", "All Bookmarks"));
  shelf.append(marks, all);
  function tabSearch() {
    const filter = input("Search tabs");
    const results = el("div", "cc-results");
    function update() {
      results.replaceChildren();
      for (const tab of state().tabs) {
        if (
          !(tab.title + " " + tab.url)
            .toLowerCase()
            .includes(filter.value.toLowerCase().trim())
        )
          continue;
        const b = command(
          tab.title,
          "tabs",
          () => host.activate(tab.id),
          tab.id === state().activeId ? "Current tab" : "",
        );
        b.firstChild?.replaceWith(favicon(tab.url));
        results.append(b);
      }
      if (!results.childElementCount)
        results.append(el("p", "", "No matching tabs"));
    }
    filter.oninput = update;
    filter.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing)
        results.querySelector("button")?.click();
    };
    update();
    popup.replaceChildren(filter, results);
    show(find, "search-tabs");
  }
  function selectTab(id: string) {
    dismiss();
    address.blur();
    host.activate(id);
  }
  let dragging: string | undefined;
  function drawTabs(s: State) {
    tabs.style.flexBasis = s.tabs.length * 233 + 16 + "px";
    const focus =
      document.activeElement?.closest<HTMLElement>(".cc-tab")?.dataset.id;
    const children = s.tabs.map((tab, index) => {
      const active = tab.id === s.activeId;
      const row = el("div", "cc-tab");
      row.dataset.id = tab.id;
      row.draggable = true;
      row.title = tab.title + "\n" + tab.url;
      row.setAttribute("role", "tab");
      row.setAttribute("aria-label", tab.title);
      row.setAttribute("aria-selected", String(active));
      row.tabIndex = active ? 0 : -1;
      row.onclick = () => selectTab(tab.id);
      row.onauxclick = (e) => {
        if (e.button === 1) host.close(tab.id);
      };
      row.oncontextmenu = (e) => {
        e.preventDefault();
        menu(
          row,
          command("New tab to the right", "plus", () =>
            host.move(host.newTab(), index + 1),
          ),
          command("Duplicate", "tabs", () => {
            const id = host.newTab(tab.url);
            if (lib.isLocal(tab)) host.move(id, index + 1);
          }),
          ...(lib.isLocal(tab)
            ? [command("Bookmark tab", "star", () => lib.edit(tab))]
            : []),
          el("hr"),
          command("Close tab", "x", () => host.close(tab.id), mod + "W"),
          command(
            "Reopen closed tab",
            "undo",
            () => host.reopen(),
            shift + mod + "T",
          ),
        );
      };
      row.onkeydown = (e) => {
        if (e.target !== row) return;
        if (e.key === "Enter" || e.key === " ") selectTab(tab.id);
        else if (e.key === "Delete") host.close(tab.id);
        else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          const target =
            (index + (e.key === "ArrowRight" ? 1 : -1) + s.tabs.length) %
            s.tabs.length;
          if (e.shiftKey) host.move(tab.id, target);
          else {
            selectTab(s.tabs[target].id);
            tabs.querySelector<HTMLElement>("[aria-selected=true]")?.focus();
          }
        } else return;
        e.preventDefault();
      };
      row.ondragstart = (e) => {
        dragging = tab.id;
        if (lib.isLocal(tab)) e.dataTransfer?.setData("text/plain", tab.title);
      };
      row.ondragover = (e) => {
        if (dragging) {
          e.preventDefault();
          row.classList.add("cc-drop");
        }
      };
      row.ondragleave = () => row.classList.remove("cc-drop");
      row.ondragend = () => {
        dragging = undefined;
      };
      row.ondrop = (e) => {
        e.preventDefault();
        row.classList.remove("cc-drop");
        if (dragging) host.move(dragging, index);
        dragging = undefined;
      };
      const close = button(
        "Close " + tab.title,
        (e) => {
          e.stopPropagation();
          host.close(tab.id);
        },
        "x",
      );
      close.tabIndex = -1;
      row.append(
        tab.loading ? el("i", "cc-loader") : favicon(tab.url),
        el("span", "", tab.title),
        close,
      );
      return row;
    });
    tabs.replaceChildren(...children);
    const active = children.find((x) => x.dataset.id === s.activeId);
    if (focus) active?.focus({ preventScroll: true });
    active?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  function drawMarks(bookmarks: Entry[]) {
    const seen = new Set<string>();
    marks.replaceChildren();
    for (const entry of bookmarks) {
      const name = entry.folder?.[0];
      if (name && seen.has(name)) continue;
      if (name) seen.add(name);
      const mark = button(
        name || entry.title,
        (e) => {
          if (name) lib.list("bookmarks", [name]);
          else lib.visit(entry, e.metaKey || e.ctrlKey);
        },
        undefined,
        "cc-mark",
      );
      mark.replaceChildren(
        name ? icon("folder") : favicon(entry.url),
        el("span", "", name || entry.title),
      );
      if (!name) mark.title = entry.title + "\n" + entry.url;
      marks.append(mark);
      if (marks.childElementCount >= 40) break;
    }
    if (!bookmarks.length) {
      const invite = button(
        "Import bookmarks",
        lib.chooseFile,
        "import",
        "cc-mark",
      );
      invite.append("Import bookmarks");
      marks.append(invite);
    }
  }
  let lastId = "",
    lastUrl = "",
    lastTabs = "",
    lastMarks = "";
  function draw(s: State) {
    const active = current(s);
    if (active.id !== lastId || active.url !== lastUrl) {
      dismiss();
      if (document.activeElement === address) address.blur();
      address.value = active.url;
      lastId = active.id;
      lastUrl = active.url;
    }
    back.disabled = !active.canGoBack;
    next.disabled = !active.canGoForward;
    star.disabled = !lib.isLocal(active);
    const saved =
      !star.disabled && s.bookmarks.some((b) => b.url === active.url);
    star.setAttribute("aria-pressed", String(saved));
    star.title = star.disabled
      ? "Only bundled pages can be bookmarked"
      : saved
        ? "Edit bookmark"
        : "Bookmark this tab";
    star.setAttribute("aria-label", star.title);
    const tabKey = JSON.stringify([s.activeId, s.tabs]);
    if (tabKey !== lastTabs) {
      lastTabs = tabKey;
      drawTabs(s);
    }
    const markKey = JSON.stringify(s.bookmarks);
    if (markKey !== lastMarks) {
      lastMarks = markKey;
      drawMarks(s.bookmarks);
    }
  }

  let selected = -1;
  function focusAddress() {
    if (document.querySelector("dialog[open]")) return;
    dismiss();
    address.focus();
    address.select();
  }
  function suggestions() {
    address.removeAttribute("aria-activedescendant");
    const q = address.value.trim().toLowerCase();
    const s = state();
    const seen = new Set<string>();
    popup.replaceChildren();
    selected = -1;
    for (const item of [...s.pages, ...s.bookmarks, ...s.history]) {
      if (
        seen.has(item.url) ||
        !(item.title + " " + item.url).toLowerCase().includes(q)
      )
        continue;
      seen.add(item.url);
      const b = button(
        item.title,
        (e) => {
          dismiss();
          address.blur();
          lib.visit(item, e.metaKey || e.ctrlKey || e.altKey);
        },
        undefined,
        "cc-command",
      );
      b.replaceChildren(
        favicon(item.url),
        el("span", "", item.title),
        el("small", "", item.url),
      );
      b.id = "cc-suggestion-" + seen.size;
      b.setAttribute("role", "option");
      b.onmousedown = (e) => e.preventDefault();
      popup.append(b);
      if (seen.size === 8) break;
    }
    if (seen.size) show(omni, "matches");
    else dismiss();
  }
  address.onfocus = () => address.select();
  address.onclick = () => {
    if (address.value === "" && !isOpen()) suggestions();
  };

  address.oninput = suggestions;
  address.onblur = () => {
    if (anchor === omni) dismiss();
    address.value = current().url;
  };
  address.onkeydown = (e) => {
    if (e.isComposing || document.querySelector("dialog[open]")) return;
    const open = isOpen() && anchor === omni;
    if (e.key === "Escape") {
      e.preventDefault();
      dismiss();
      address.value = current().url;
      address.select();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        if (
          address.selectionStart === 0 &&
          address.selectionEnd === address.value.length
        )
          address.value = "";
        suggestions();
      }
      const options = Array.from(popup.querySelectorAll("button"));
      if (!isOpen() || !options.length) return;
      selected =
        e.key === "ArrowDown"
          ? (selected + 1) % options.length
          : selected <= 0
            ? options.length - 1
            : selected - 1;
      options.forEach((b, i) =>
        b.setAttribute("aria-selected", String(i === selected)),
      );
      address.setAttribute("aria-activedescendant", options[selected].id);
      options[selected].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      const value = address.value.trim();
      const choice = open
        ? popup.querySelectorAll("button")[Math.max(0, selected)]
        : undefined;
      if (
        choice &&
        (selected >= 0 || (!value.includes("://") && !value.includes(".")))
      )
        choice.dispatchEvent(new MouseEvent("click", { altKey: e.altKey }));
      else {
        dismiss();
        address.blur();
        if (!value) return;
        if (host.online) {
          if (e.altKey) host.newTab(value);
          else host.navigate(value);
          return;
        }
        const known = [...state().bookmarks, ...state().history].find(
          (x) => x.url === value,
        );
        if (known) lib.visit(known, e.altKey);
        else if (e.altKey && state().pages.some((x) => x.url === value))
          host.newTab(value);
        else host.navigate(value);
      }
    }
  };
  function keys(e: KeyboardEvent) {
    if (
      e.defaultPrevented ||
      e.isComposing ||
      document.querySelector("dialog[open]")
    )
      return;
    if (isOpen() && anchor !== omni) {
      if (e.key === "Escape") {
        e.preventDefault();
        dismiss();
        anchor?.focus();
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const items = Array.from(
          popup.querySelectorAll<HTMLElement>("input,button"),
        );
        const i = items.indexOf(document.activeElement as HTMLElement);
        items[
          (i + items.length + (e.key === "ArrowDown" ? 1 : -1)) % items.length
        ]?.focus();
        return;
      }
    }
    const key = e.key.toLowerCase();
    if (!(e.metaKey || e.ctrlKey || e.altKey || key === "f6")) return;
    const s = state();
    const cycle = (offset: number) =>
      selectTab(
        s.tabs[
          (s.tabs.findIndex((x) => x.id === s.activeId) +
            s.tabs.length +
            offset) %
            s.tabs.length
        ].id,
      );
    const primary = mac ? e.metaKey : e.ctrlKey;
    let run: (() => void) | undefined;
    if (key === "f6") run = focusAddress;
    else if (e.ctrlKey && key === "tab") run = () => cycle(e.shiftKey ? -1 : 1);
    else if (e.altKey && key === "arrowleft") run = () => host.back();
    else if (e.altKey && key === "arrowright") run = () => host.forward();
    else if (primary) {
      if (key === "l") run = focusAddress;
      if (key === "t") run = e.shiftKey ? () => host.reopen() : newTab;
      if (key === "w" && !e.shiftKey) run = () => host.close(s.activeId);
      if (key === "r") run = () => host.reload();
      if (key === "d" && !e.shiftKey) run = () => lib.edit(current());
      if (key === "b" && e.shiftKey) run = toggleBar;
      if (
        (mac && e.code === "KeyB" && e.altKey) ||
        (!mac && key === "o" && e.shiftKey)
      )
        run = () => lib.list("bookmarks");
      if (key === (mac ? "y" : "h")) run = () => lib.list("history");
      if (e.shiftKey && key === "a") run = tabSearch;
      if (e.shiftKey && e.code === "BracketLeft") run = () => cycle(-1);
      if (e.shiftKey && e.code === "BracketRight") run = () => cycle(1);
      if (!e.shiftKey && key === "[") run = () => host.back();
      if (!e.shiftKey && key === "]") run = () => host.forward();
      if (/^[1-9]$/.test(key)) {
        const tab = s.tabs.at(key === "9" ? -1 : Number(key) - 1);
        if (tab) run = () => selectTab(tab.id);
      }
    }
    if (run) {
      e.preventDefault();
      dismiss();
      run();
    }
  }
  window.addEventListener("keydown", keys);
  window.addEventListener("resize", dismiss);
  window.addEventListener("blood-focus-location", focusAddress);
  const unsubscribe = host.subscribe(draw);
  draw(state());
  return () => {
    unsubscribe();
    window.removeEventListener("keydown", keys);
    window.removeEventListener("resize", dismiss);
    window.removeEventListener("blood-focus-location", focusAddress);
    dismiss();
    lib.dialog.close();
    shell.remove();
  };
}
